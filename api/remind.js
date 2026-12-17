// Daily reminder (Vercel cron, see vercel.json): notifies leaders of tomorrow's announced meetings.
const handler = require("./account.js");
module.exports = (req, res) => { req.query = Object.assign({}, req.query, { action: "cron" }); return handler(req, res); };
