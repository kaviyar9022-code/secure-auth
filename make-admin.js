const env = require('./config');
const mongoose = require('mongoose');
const { User } = require('./models');

(async () => {
  const email = (process.argv[2] || '').toLowerCase();
  await mongoose.connect(env.MONGO_URI);
  const user = await User.findOneAndUpdate({ email }, { role: 'admin' });
  console.log(user ? `${email} is now an admin` : 'User not found. Register first.');
  await mongoose.disconnect();
})();
