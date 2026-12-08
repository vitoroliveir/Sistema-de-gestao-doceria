module.exports = {
  testEnvironment: 'jsdom',
  setupFiles: ['<rootDir>/test/setup.js'],
  testMatch: ['<rootDir>/test/**/*.spec.js'],
  collectCoverageFrom: ['src/app/**/*.js'],
  coverageDirectory: 'coverage'
};
