const mongoose = require('mongoose');
const User = require('./user.model');

const isValidObjectId = (id) => mongoose.Types.ObjectId.isValid(id);

const findById = async (userId) => {
  if (!isValidObjectId(userId)) return null;
  return User.findById(userId);
};

const updatePrivacyById = async (userId, privacyPatch) => {
  const setFields = {};
  for (const [key, value] of Object.entries(privacyPatch)) {
    setFields[`privacy.${key}`] = value;
  }

  return User.findByIdAndUpdate(
    userId,
    { $set: setFields },
    { new: true, runValidators: true }
  );
};

module.exports = {
  findById,
  updatePrivacyById,
};