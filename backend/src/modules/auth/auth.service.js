const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const authRepository = require('./auth.repository');

const signToken = (user) => {
  return jwt.sign(
    { userId: user._id.toString(), role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
};

const formatUser = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  bikeModel: user.bikeModel,
  homeRegion: user.homeRegion,
  trustScore: user.trustScore,
  isTrailScout: user.isTrailScout,
  privacy: user.privacy,
  creatorProfile: {
    status: user.creatorProfile.status,
    instagramHandle: user.creatorProfile.instagramHandle,
  },
});

const registerRider = async ({ name, email, password, bikeModel = '', homeRegion = '' }) => {
  const existingUser = await authRepository.findByEmail(email);
  if (existingUser) {
    const error = new Error('An account with this email already exists');
    error.statusCode = 409;
    throw error;
  }

  const salt = await bcrypt.genSalt(10);
  const passwordHash = await bcrypt.hash(password, salt);

  const user = await authRepository.createUser({
    name,
    email,
    passwordHash,
    bikeModel,
    homeRegion,
  });

  const token = signToken(user);
  return { token, user: formatUser(user) };
};

const loginRider = async ({ email, password }) => {
  const user = await authRepository.findByEmailWithPassword(email);
  if (!user) {
    const error = new Error('Invalid email or password');
    error.statusCode = 401;
    throw error;
  }

  const isMatch = await bcrypt.compare(password, user.passwordHash);
  if (!isMatch) {
    const error = new Error('Invalid email or password');
    error.statusCode = 401;
    throw error;
  }

  const token = signToken(user);
  return { token, user: formatUser(user) };
};

module.exports = {
  registerRider,
  loginRider,
};