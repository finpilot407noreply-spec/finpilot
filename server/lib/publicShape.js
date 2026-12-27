const { currentPlan } = require('./plans');

// Strips private fields (password hash) before anything is sent to the browser.
function publicUser(u) {
  const plan = currentPlan(u);
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    currency: u.currency,
    created_at: u.created_at,
    plan,
    plan_expires_at: plan === 'free' ? null : u.plan_expires_at,
  };
}

module.exports = { publicUser };
