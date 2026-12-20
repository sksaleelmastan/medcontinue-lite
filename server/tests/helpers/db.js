const mongoose = require('mongoose');
require('../../src/models/User');
require('../../src/models/CarePlan');
require('../../src/models/DoseLog');
require('../../src/models/VitalReading');
require('../../src/models/Alert');
require('../../src/models/CaregiverLink');

async function connect() {
  const uri = process.env.TEST_MONGODB_URI;
  if (!uri) {
    throw new Error('TEST_MONGODB_URI is not set. Check server/.env');
  }
  if (!uri.includes('medcontinue_test')) {
    throw new Error('TEST_MONGODB_URI must point to the medcontinue_test database');
  }
  await mongoose.connect(uri);
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
}

async function clear() {
  const collections = mongoose.connection.collections;
  for (const key of Object.keys(collections)) {
    await collections[key].deleteMany({});
  }
}

async function disconnect() {
  await mongoose.disconnect();
}

module.exports = { connect, clear, disconnect };