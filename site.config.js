// Site details used by the game at runtime.
// The web address and contact email below are placeholders. Don't edit them by
// hand: run  python tools/release.py --domain yourdomain.com --email you@yourdomain.com
// and the upload-ready copy in dist/ gets the real values everywhere.

export default {
  name: 'TierDrop',
  supportUrl: '',
  origin: 'https://genericcooper.github.io',
  email: 'marcuscooper10@gmail.com',

  // Rules you may want to tune.
  timerSeconds: 90,
  hotTakeAt: 3, // "Hot Take" token: this many cards or more away from the crowd's pick
  oracleAt: 7, // "Oracle" token: this many days in a row
};
