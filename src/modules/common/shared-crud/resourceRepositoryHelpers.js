function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function applyPopulate(queryBuilder, populate) {
  if (!populate) return queryBuilder;

  if (Array.isArray(populate)) {
    return populate.reduce(
      (builder, populateItem) => builder.populate(populateItem),
      queryBuilder,
    );
  }

  return queryBuilder.populate(populate);
}

async function runPagedQuery({
  model,
  query,
  page,
  limit,
  sortBy,
  sortDir,
  populate,
}) {
  const skip = (page - 1) * limit;
  const sort = { [sortBy]: sortDir === "asc" ? 1 : -1 };

  const itemsQuery = applyPopulate(model.find(query), populate)
    .sort(sort)
    .skip(skip)
    .limit(limit)
    .lean();

  const [items, total] = await Promise.all([
    itemsQuery,
    model.countDocuments(query),
  ]);

  const totalPages = Math.ceil(total / limit);
  const hasNextPage = page < totalPages;
  const hasPrevPage = page > 1;

  return { items, total, totalPages, page, limit, hasNextPage, hasPrevPage };
}

function findActiveById(model, id, populate) {
  const queryBuilder = model.findOne({ _id: id, isDeleted: false });
  return applyPopulate(queryBuilder, populate).lean();
}

function updateActiveById(model, id, patch, populate) {
  const queryBuilder = model.findOneAndUpdate(
    { _id: id, isDeleted: false },
    patch,
    { new: true },
  );
  return applyPopulate(queryBuilder, populate).lean();
}

function softDeleteActiveById(model, id, extraPatch = {}) {
  return model
    .findOneAndUpdate(
      { _id: id, isDeleted: false },
      { isDeleted: true, deletedAt: new Date(), ...extraPatch },
      { new: true },
    )
    .lean();
}

export {
  escapeRegex,
  applyPopulate,
  findActiveById,
  runPagedQuery,
  softDeleteActiveById,
  updateActiveById,
};
