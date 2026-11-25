// Adds Firebase (for phone notifications) only when google-services.json is in the project,
// so the app still builds before Firebase is set up.
const fs = require('fs');
const path = require('path');

module.exports = ({ config }) => {
  const firebase = fs.existsSync(path.join(__dirname, 'google-services.json'));
  return {
    ...config,
    android: { ...config.android, ...(firebase ? { googleServicesFile: './google-services.json' } : {}) },
  };
};
