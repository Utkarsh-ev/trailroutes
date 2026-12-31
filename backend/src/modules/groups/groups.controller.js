const groupsService = require('./groups.service');

const createGroup = async (req, res) => {
  try {
    const group = await groupsService.createGroup(req.user.id, req.body);
    return res.status(201).json({
      message: 'Riding group created successfully.',
      group,
    });
  } catch (error) {
    if (error.name === 'ValidationError') {
      return res.status(400).json({ message: error.message });
    }
    const status = error.statusCode || 500;
    return res.status(status).json({
      message: error.message || 'Server error creating riding group',
    });
  }
};

const getGroups = async (req, res) => {
  try {
    const result = await groupsService.listGroups(req.query);
    return res.status(200).json(result);
  } catch (error) {
    const status = error.statusCode || 500;
    return res.status(status).json({
      message: error.message || 'Server error fetching riding groups',
    });
  }
};

module.exports = {
  createGroup,
  getGroups,
};
