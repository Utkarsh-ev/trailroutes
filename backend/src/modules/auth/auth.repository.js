const User = require('../users/user.model');

const findByEmail = async (email) => {
  return User.findOne({ email: email.toLowerCase().trim() });
};

const findByEmailWithPassword = async (email) => {
  return User.findOne({ email: email.toLowerCase().trim() }).select('+passwordHash');
};

const createUser = async (userData) => {
  return User.create(userData);
};

module.exports = {
  findByEmail,
  findByEmailWithPassword,
  createUser,
};