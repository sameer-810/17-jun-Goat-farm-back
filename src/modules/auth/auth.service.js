import bcrypt from "bcryptjs";
import crypto from "crypto";
import jwt from "jsonwebtoken";
import { env } from "../../config/env.js";
import { AppError } from "../../utils/AppError.js";
import { ROLES } from "../../config/roles.js";
import { userRepository } from "../user/user.repository.js";
import { userService } from "../user/user.service.js";
import { farmService } from "../farm/farm.service.js";
import {
  sendEmail,
  welcomeEmail,
  passwordResetEmail,
  emailVerificationEmail,
} from "../../utils/emailService.js";

// Fixed-cost hash compared against when the email is unknown, so login timing
// doesn't reveal whether an account exists (user-enumeration defense).
const DUMMY_HASH = bcrypt.hashSync("timing-equalizer-not-a-real-password", 12);

// Cryptographically-random 6-digit code (emailed OTP / reset / verify codes).
const sixDigitCode = () => String(crypto.randomInt(100000, 1000000));

const authService = {
  async login({ email, password }) {
    const user = await userRepository.findByEmail(email);
    // Always run a bcrypt compare (dummy hash when unknown) so the response
    // time / error is identical for "no such email" and "wrong password".
    const ok = await bcrypt.compare(
      password,
      user ? user.passwordHash : DUMMY_HASH,
    );
    if (!user || !ok) throw new AppError("Invalid credentials", 401);
    // "Disabled" is only revealed AFTER credentials are proven correct.
    if (!user.isActive) throw new AppError("Account disabled", 403);

    await userRepository.updateById(user._id, { lastLoginAt: new Date() });

    const accessToken = this.generateAccessToken(user);
    const refreshToken = this.generateRefreshToken(user);
    await userRepository.updateById(user._id, { refreshToken });

    return { accessToken, refreshToken, user };
  },

  /**
   * Public sign-up. The person picks one of:
   *  - farmName → start a new, empty farm and become its Owner;
   *  - joinCode → join that farm as a client.
   * Older app versions send neither; they join the original farm as a
   * client, which is how sign-up worked before farms existed.
   * A role sent in the body is never trusted.
   */
  async register(data) {
    const { farmName, joinCode, ...person } = data;
    if (farmName && joinCode) {
      throw new AppError(
        "Choose either a new farm or a join code, not both",
        400,
      );
    }

    // Check the email/phone first so a failed sign-up leaves nothing behind.
    await userService.assertEmailAndPhoneFree(
      String(person.email).toLowerCase(),
      person.phone,
    );

    let farm;
    let role = ROLES.CLIENT;
    let createdFarm = false;
    if (farmName) {
      farm = await farmService.create({ name: farmName });
      role = ROLES.OWNER;
      createdFarm = true;
    } else if (joinCode) {
      farm = await farmService.getByJoinCode(joinCode);
      if (!farm) {
        throw new AppError(
          "No farm found with that join code. Check the code with your farm.",
          404,
        );
      }
    } else {
      farm = await farmService.getDefault();
      if (!farm) throw new AppError("Farm not found", 404);
    }

    let user;
    try {
      user = await userService.createUser({ ...person, role, farmId: farm._id });
    } catch (err) {
      if (createdFarm) await farmService.removeUnused(farm._id);
      throw err;
    }
    if (createdFarm) farm = await farmService.setOwner(farm._id, user._id);

    const verificationToken = sixDigitCode();
    await userRepository.updateById(user._id, {
      emailVerificationToken: verificationToken,
    });

    sendEmail({
      to: user.email,
      ...emailVerificationEmail({
        name: user.firstName,
        verificationToken,
      }),
    }).catch(() => {});
    sendEmail({
      to: user.email,
      ...welcomeEmail({ name: user.firstName }),
    }).catch(() => {});

    const accessToken = this.generateAccessToken(user);
    const refreshToken = this.generateRefreshToken(user);
    await userRepository.updateById(user._id, { refreshToken });

    return { accessToken, refreshToken, user, farm };
  },

  async refreshToken(token) {
    if (!token) throw new AppError("Refresh token required", 400);
    try {
      const decoded = jwt.verify(token, env.JWT_REFRESH_SECRET);
      const user = await userRepository.findById(decoded.sub);
      if (!user || user.refreshToken !== token) {
        throw new AppError("Invalid refresh token", 401);
      }
      const accessToken = this.generateAccessToken(user);
      const newRefreshToken = this.generateRefreshToken(user);
      await userRepository.updateById(user._id, {
        refreshToken: newRefreshToken,
      });
      return { accessToken, refreshToken: newRefreshToken };
    } catch {
      throw new AppError("Invalid refresh token", 401);
    }
  },

  generateAccessToken(user) {
    return jwt.sign(
      { sub: String(user._id), role: user.role, farmId: String(user.farmId) },
      env.JWT_ACCESS_SECRET,
      { expiresIn: env.JWT_ACCESS_EXPIRES_IN },
    );
  },

  generateRefreshToken(user) {
    return jwt.sign({ sub: String(user._id) }, env.JWT_REFRESH_SECRET, {
      expiresIn: env.JWT_REFRESH_EXPIRES_IN,
    });
  },

  async forgotPassword({ email }) {
    const user = await userRepository.findByEmail(email);
    if (!user) {
      return { message: "If the email exists, a reset code has been sent" };
    }
    const resetToken = sixDigitCode();
    const resetTokenExpiry = new Date(Date.now() + 60 * 60 * 1000); // 1 hour
    await userRepository.updateById(user._id, {
      passwordResetToken: resetToken,
      passwordResetExpires: resetTokenExpiry,
    });
    sendEmail({
      to: user.email,
      ...passwordResetEmail({ name: user.firstName, resetToken }),
    }).catch(() => {});
    return { message: "If the email exists, a reset code has been sent" };
  },

  async resetPassword({ token, password }) {
    const user = await userRepository.findByResetToken(token);
    if (!user || user.passwordResetToken !== token) {
      throw new AppError("Invalid reset token", 400);
    }
    if (!user.passwordResetExpires || user.passwordResetExpires < new Date()) {
      throw new AppError("Reset token has expired", 400);
    }
    const passwordHash = await bcrypt.hash(password, 12);
    await userRepository.updateById(user._id, {
      passwordHash,
      passwordResetToken: null,
      passwordResetExpires: null,
      refreshToken: null,
    });
    return { message: "Password reset successful" };
  },

  async logout({ refreshToken }) {
    if (!refreshToken) return { message: "Logged out" };
    try {
      const decoded = jwt.verify(refreshToken, env.JWT_REFRESH_SECRET);
      const user = await userRepository.findById(decoded.sub);
      if (user && user.refreshToken === refreshToken) {
        await userRepository.updateById(user._id, { refreshToken: null });
      }
    } catch {
      // ignore — respond success regardless
    }
    return { message: "Logged out successfully" };
  },

  async verifyEmail({ token, email }) {
    // Only the code we emailed works. (The old fixed "123456" shortcut is
    // gone: with public sign-up it would let anyone verify any email.)
    const user = await userRepository.findByEmailVerificationToken(token);
    if (!user || user.emailVerificationToken !== token) {
      throw new AppError("Invalid verification token", 400);
    }
    if (email && String(user.email).toLowerCase() !== email.toLowerCase()) {
      throw new AppError("Invalid verification token", 400);
    }
    await userRepository.updateById(user._id, {
      emailVerified: true,
      emailVerificationToken: null,
    });
    return { message: "Email verified", emailVerified: true };
  },

  async resendVerification({ email }) {
    const user = await userRepository.findByEmail(email);
    if (!user) throw new AppError("User not found", 404);
    if (user.emailVerified) throw new AppError("Email already verified", 400);
    const verificationToken = sixDigitCode();
    await userRepository.updateById(user._id, {
      emailVerificationToken: verificationToken,
    });
    sendEmail({
      to: user.email,
      ...emailVerificationEmail({ name: user.firstName, verificationToken }),
    }).catch(() => {});
    return { message: "Verification email sent" };
  },

  /** Optional OTP login assist — emails a 6-digit code valid for 10 min. */
  async requestOtp({ email }) {
    const user = await userRepository.findByEmail(email);
    if (!user) return { message: "If the email exists, an OTP has been sent" };
    const otp = sixDigitCode();
    await userRepository.updateById(user._id, {
      otpCode: otp,
      otpExpires: new Date(Date.now() + 10 * 60 * 1000),
    });
    sendEmail({
      to: user.email,
      subject: "Your login code",
      text: `Your one-time login code is ${otp}`,
      html: `<p>Your one-time login code is <b>${otp}</b></p>`,
    }).catch(() => {});
    return { message: "If the email exists, an OTP has been sent" };
  },

  async verifyOtp({ email, otp }) {
    const user = await userRepository.findByEmail(email);
    if (!user || !user.otpCode || user.otpCode !== otp) {
      throw new AppError("Invalid OTP", 400);
    }
    if (!user.otpExpires || user.otpExpires < new Date()) {
      throw new AppError("OTP expired", 400);
    }
    // Mirror the login checks — OTP must not log in a disabled account.
    if (!user.isActive) throw new AppError("Account disabled", 403);
    await userRepository.updateById(user._id, {
      otpCode: null,
      otpExpires: null,
      lastLoginAt: new Date(),
    });
    const accessToken = this.generateAccessToken(user);
    const refreshToken = this.generateRefreshToken(user);
    await userRepository.updateById(user._id, { refreshToken });
    return { accessToken, refreshToken, user };
  },
};

export { authService };
