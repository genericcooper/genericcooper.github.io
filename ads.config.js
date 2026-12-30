// The one file for ad settings. While `client` is empty no ad code loads and
// the slots take up no space.
//
// To go live with AdSense:
//   1. client             your publisher id, e.g. 'ca-pub-1234567890123456'
//   2. slots.*.unit       the ad unit ids from AdSense > Ads > By ad unit
//   3. python tools/release.py ...   also writes ads.txt and the verification tag
//
// Add ?ads=preview to any page address to see the reserved spaces outlined.

export default {
  provider: 'adsense',
  host: 'genericcooper.github.io', // Set by the release script to prevent requests on staging copies.
  client: '',

  slots: {
    // Below the home scene and practice guide.
    leaderboard: { unit: '', wide: [728, 90], narrow: [320, 100], wideFrom: 780 },
    // On the results screen, between the score and the share ticket.
    result: { unit: '', wide: [336, 280], narrow: [320, 100], wideFrom: 720 },
  },

  // AdSense for games (H5 Games Ads). Only ever runs between practice rounds,
  // never around the daily list. Needs a separate approval from Google.
  h5Games: { enabled: false, frequencyHint: '120s' },

  // Ads stay off on localhost so test clicks never reach your account.
  allowOnLocalhost: false,
};
