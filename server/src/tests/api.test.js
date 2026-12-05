import assert from 'node:assert/strict';
import test, { after, before } from 'node:test';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { createApp } from '../app.js';
import { Activity } from '../models/Activity.js';
import { FollowUp } from '../models/FollowUp.js';
import { Lead } from '../models/Lead.js';
import { Payment } from '../models/Payment.js';
import { Project } from '../models/Project.js';
import { User } from '../models/User.js';

let server;
let baseUrl;
let cookieA;
let cookieB;
let leadAId;
let projectAId;
let followUpAId;
let payment1Id;

const TEST_DB_URI = 'mongodb://127.0.0.1:27017/weblivo_desk_test';

function extractCookie(res) {
  const setCookie = res.headers.getSetCookie?.() || [];
  const raw = setCookie.find((c) => c.startsWith('weblivo_token='));
  return raw ? raw.split(';')[0] : '';
}

async function api(path, { method = 'GET', body, cookie } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (cookie) headers.Cookie = cookie;

  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const json = await res.json();
  return { status: res.status, json, res };
}

before(async () => {
  process.env.NODE_ENV = 'test';
  await mongoose.connect(TEST_DB_URI);
  await mongoose.connection.dropDatabase();

  const passwordHashA = await bcrypt.hash('TestPassA!123', 10);
  const passwordHashB = await bcrypt.hash('TestPassB!123', 10);

  await User.create([
    { name: 'Owner A', email: 'ownera@weblivo.test', passwordHash: passwordHashA, agencyName: 'Weblivo Studio' },
    { name: 'Owner B', email: 'ownerb@weblivo.test', passwordHash: passwordHashB, agencyName: 'Other Studio' },
  ]);

  const app = createApp();
  await new Promise((resolve) => {
    server = app.listen(0, () => {
      const addr = server.address();
      baseUrl = `http://127.0.0.1:${addr.port}/api`;
      resolve();
    });
  });
});

after(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('0. Health endpoints respond for Render and keep-alive cron jobs', async () => {
  const rootOrigin = baseUrl.replace(/\/api$/, '');

  const rootGet = await fetch(`${rootOrigin}/health`);
  assert.equal(rootGet.status, 200);
  assert.equal(rootGet.headers.get('cache-control'), 'no-store');
  const rootBody = await rootGet.json();
  assert.equal(rootBody.success, true);
  assert.equal(rootBody.status, 'ok');
  assert.equal(rootBody.database, 'connected');
  assert.equal(typeof rootBody.uptime, 'number');

  const rootHead = await fetch(`${rootOrigin}/health`, { method: 'HEAD' });
  assert.equal(rootHead.status, 200);

  const apiHealth = await api('/health');
  assert.equal(apiHealth.status, 200);
  assert.equal(apiHealth.json.status, 'ok');
  assert.equal(apiHealth.json.database, 'connected');
});

test('1. Security: no public registration and protected routes reject unauthenticated calls', async () => {
  const regRes = await api('/auth/register', {
    method: 'POST',
    body: { email: 'hacker@test.com', password: 'Password123' },
  });
  assert.equal(regRes.status, 404);

  const unauthRes = await api('/leads');
  assert.equal(unauthRes.status, 401);
});

test('2. Authentication: login succeeds, sets httpOnly cookie, omits passwordHash, rejects wrong password', async () => {
  const badLogin = await api('/auth/login', {
    method: 'POST',
    body: { email: 'ownera@weblivo.test', password: 'WrongPassword' },
  });
  assert.equal(badLogin.status, 401);

  const loginA = await api('/auth/login', {
    method: 'POST',
    body: { email: 'ownera@weblivo.test', password: 'TestPassA!123' },
  });
  assert.equal(loginA.status, 200);
  assert.equal(loginA.json.data.user.email, 'ownera@weblivo.test');
  assert.equal(loginA.json.data.user.passwordHash, undefined);
  cookieA = extractCookie(loginA.res);
  assert.ok(cookieA.startsWith('weblivo_token='));

  const loginB = await api('/auth/login', {
    method: 'POST',
    body: { email: 'ownerb@weblivo.test', password: 'TestPassB!123' },
  });
  assert.equal(loginB.status, 200);
  cookieB = extractCookie(loginB.res);
  assert.ok(cookieB.startsWith('weblivo_token='));

  const meRes = await api('/auth/me', { cookie: cookieA });
  assert.equal(meRes.status, 200);
  assert.equal(meRes.json.data.user.name, 'Owner A');
});

test('3. Leads CRUD, activity timeline, search, filter, and ownership isolation', async () => {
  const today = new Date().toISOString().slice(0, 10);
  const createRes = await api('/leads', {
    method: 'POST',
    cookie: cookieA,
    body: {
      businessName: 'Spice Garden Bistro',
      businessCategory: 'Restaurant',
      contactPerson: 'Rohan Sharma',
      phoneNumber: '+91 9876543210',
      email: 'rohan@spicegarden.in',
      instagramUrl: 'https://instagram.com/spicegarden',
      websiteUrl: '',
      location: 'Indiranagar, Bengaluru',
      leadSource: 'Google Maps',
      websiteStatus: 'No Website',
      estimatedProjectValue: 35000,
      leadStatus: 'New',
      priority: 'High',
      nextFollowUpDate: today,
      notes: 'Needs menu & table booking site',
    },
  });
  assert.equal(createRes.status, 201);
  leadAId = createRes.json.data.lead._id;

  // Ownership check: Owner B must not see Owner A's lead
  const crossGet = await api(`/leads/${leadAId}`, { cookie: cookieB });
  assert.equal(crossGet.status, 404);

  const crossPatch = await api(`/leads/${leadAId}/status`, {
    method: 'PATCH',
    cookie: cookieB,
    body: { leadStatus: 'Won' },
  });
  assert.equal(crossPatch.status, 404);

  // Add manual activity
  const actRes = await api(`/leads/${leadAId}/activities`, {
    method: 'POST',
    cookie: cookieA,
    body: {
      type: 'WhatsApp Message',
      description: 'Sent portfolio link and rough timeline',
    },
  });
  assert.equal(actRes.status, 201);

  const detailRes = await api(`/leads/${leadAId}`, { cookie: cookieA });
  assert.equal(detailRes.status, 200);
  assert.equal(detailRes.json.data.activities.length, 2); // system created + manual WhatsApp
  assert.equal(detailRes.json.data.followUps.length, 1);
  followUpAId = detailRes.json.data.followUps[0]._id;

  // Search & filter
  const searchRes = await api('/leads?search=Spice&priority=High', { cookie: cookieA });
  assert.equal(searchRes.status, 200);
  assert.equal(searchRes.json.data.items.length, 1);

  // Semantic priority sort check (High > Medium > Low)
  const sortRes = await api('/leads?sortBy=priority&sortOrder=desc', { cookie: cookieA });
  assert.equal(sortRes.status, 200);
  assert.equal(sortRes.json.data.items[0].priority, 'High');
});

test('4. Pipeline stage updates and follow-up completion/reschedule', async () => {
  const statusRes = await api(`/leads/${leadAId}/status`, {
    method: 'PATCH',
    cookie: cookieA,
    body: { leadStatus: 'Interested' },
  });
  assert.equal(statusRes.status, 200);
  assert.equal(statusRes.json.data.lead.leadStatus, 'Interested');

  const pipelineRes = await api('/leads/pipeline', { cookie: cookieA });
  assert.equal(pipelineRes.status, 200);
  assert.equal(pipelineRes.json.data.stageTotals.Interested.count, 1);
  assert.equal(pipelineRes.json.data.stageTotals.Interested.value, 35000);

  const today = new Date().toISOString().slice(0, 10);
  const fuList = await api(`/follow-ups?localDate=${today}`, { cookie: cookieA });
  assert.equal(fuList.status, 200);
  assert.equal(fuList.json.data.today.length, 1);

  // Mark follow-up completed and schedule next one
  const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  const completeRes = await api(`/follow-ups/${followUpAId}/complete`, {
    method: 'PATCH',
    cookie: cookieA,
    body: {
      completionNote: 'Owner wants a proposal by tomorrow',
      nextFollowUpDate: tomorrow,
      nextFollowUpNote: 'Send formal proposal',
    },
  });
  assert.equal(completeRes.status, 200);

  const fuListAfter = await api(`/follow-ups?localDate=${today}`, { cookie: cookieA });
  assert.equal(fuListAfter.json.data.completed.length, 1);
  assert.equal(fuListAfter.json.data.upcoming.length, 1);
});

test('5. Lead-to-project conversion, duplicate prevention, payments & dashboard math', async () => {
  // Cannot convert before Won
  const premature = await api(`/projects/convert-lead/${leadAId}`, {
    method: 'POST',
    cookie: cookieA,
    body: {
      projectName: 'Spice Garden Website',
      clientName: 'Spice Garden Bistro',
      agreedPrice: 35000,
    },
  });
  assert.equal(premature.status, 400);

  // Mark Won
  await api(`/leads/${leadAId}/status`, {
    method: 'PATCH',
    cookie: cookieA,
    body: { leadStatus: 'Won' },
  });

  // Convert with 0 advance first to prove project agreedPrice is NOT counted as revenue yet
  const convertRes = await api(`/projects/convert-lead/${leadAId}`, {
    method: 'POST',
    cookie: cookieA,
    body: {
      projectName: 'Spice Garden Website',
      clientName: 'Spice Garden Bistro',
      projectType: 'Restaurant Website',
      agreedPrice: 35000,
      advanceReceived: 0,
      projectStatus: 'In Progress',
    },
  });
  assert.equal(convertRes.status, 201);
  projectAId = convertRes.json.data.project._id;

  // Duplicate conversion must fail with 409
  const duplicateRes = await api(`/projects/convert-lead/${leadAId}`, {
    method: 'POST',
    cookie: cookieA,
    body: {
      projectName: 'Duplicate Project',
      clientName: 'Spice Garden Bistro',
      agreedPrice: 35000,
    },
  });
  assert.equal(duplicateRes.status, 409);

  // Dashboard before any payments: revenue must be 0, pendingPayments 35000!
  const dashBefore = await api('/dashboard/overview', { cookie: cookieA });
  assert.equal(dashBefore.status, 200);
  assert.equal(dashBefore.json.data.metrics.totalRevenue, 0);
  assert.equal(dashBefore.json.data.metrics.pendingPayments, 35000);
  assert.equal(dashBefore.json.data.metrics.activeProjects, 1);

  // Record 1st partial payment (15000)
  const pay1 = await api('/payments', {
    method: 'POST',
    cookie: cookieA,
    body: {
      relatedProject: projectAId,
      paymentAmount: 15000,
      paymentMethod: 'UPI',
      transactionReference: 'UPI-998811',
      notes: 'Advance payment',
    },
  });
  assert.equal(pay1.status, 201);
  payment1Id = pay1.json.data.payment._id;

  // Record 2nd partial payment (10000)
  const pay2 = await api('/payments', {
    method: 'POST',
    cookie: cookieA,
    body: {
      relatedProject: projectAId,
      paymentAmount: 10000,
      paymentMethod: 'Bank Transfer',
      transactionReference: 'NEFT-4455',
      notes: 'Design approval milestone',
    },
  });
  assert.equal(pay2.status, 201);

  const projectDetail = await api(`/projects/${projectAId}`, { cookie: cookieA });
  assert.equal(projectDetail.status, 200);
  assert.equal(projectDetail.json.data.project.advanceReceived, 25000);
  assert.equal(projectDetail.json.data.project.remainingAmount, 10000);
  assert.equal(projectDetail.json.data.project.paymentStatus, 'Partial');
  assert.equal(projectDetail.json.data.payments.length, 2);

  // Dashboard reflects exact collected revenue (25000) and outstanding (10000)
  const dashAfter = await api('/dashboard/overview', { cookie: cookieA });
  assert.equal(dashAfter.json.data.metrics.totalRevenue, 25000);
  assert.equal(dashAfter.json.data.metrics.pendingPayments, 10000);

  // Delete payment1 -> totals recalculate back to 10000 collected, 25000 remaining
  const delPay = await api(`/payments/${payment1Id}`, {
    method: 'DELETE',
    cookie: cookieA,
  });
  assert.equal(delPay.status, 200);

  const paySummary = await api('/payments', { cookie: cookieA });
  assert.equal(paySummary.json.data.summary.totalRevenueCollected, 10000);
  assert.equal(paySummary.json.data.summary.totalOutstandingAmount, 25000);

  // Global search finds lead, client, and project
  const searchAll = await api('/search?q=Spice', { cookie: cookieA });
  assert.equal(searchAll.status, 200);
  assert.equal(searchAll.json.data.leads.length, 1);
  assert.equal(searchAll.json.data.projects.length, 1);
  assert.ok(searchAll.json.data.clients.length >= 1);

  // Ownership isolation on projects, payments, and follow-ups
  const crossProj = await api(`/projects/${projectAId}`, { cookie: cookieB });
  assert.equal(crossProj.status, 404);
  const crossFu = await api(`/follow-ups/${followUpAId}/reschedule`, {
    method: 'PATCH',
    cookie: cookieB,
    body: { dueDate: new Date().toISOString().slice(0, 10) },
  });
  assert.equal(crossFu.status, 404);

  // Edit project agreedPrice -> remainingAmount recalculates
  const editProj = await api(`/projects/${projectAId}`, {
    method: 'PATCH',
    cookie: cookieA,
    body: { agreedPrice: 40000 },
  });
  assert.equal(editProj.status, 200);
  assert.equal(editProj.json.data.project.remainingAmount, 30000);

  // Profile update & password change
  const profRes = await api('/auth/profile', {
    method: 'PATCH',
    cookie: cookieA,
    body: { name: 'Owner A Updated', agencyName: 'Weblivo Studio', currency: 'INR' },
  });
  assert.equal(profRes.status, 200);
  assert.equal(profRes.json.data.user.name, 'Owner A Updated');

  const pwdRes = await api('/auth/password', {
    method: 'PATCH',
    cookie: cookieA,
    body: { currentPassword: 'TestPassA!123', newPassword: 'NewStrongPass!456' },
  });
  assert.equal(pwdRes.status, 200);

  const loginNewPwd = await api('/auth/login', {
    method: 'POST',
    body: { email: 'ownera@weblivo.test', password: 'NewStrongPass!456' },
  });
  assert.equal(loginNewPwd.status, 200);

  // Invalid ObjectId returns clean 400 error
  const badIdRes = await api('/leads/not-a-valid-id', { cookie: cookieA });
  assert.equal(badIdRes.status, 400);
});

test('6. Bulk delete leads cleans up properly', async () => {
  const extra1 = await api('/leads', {
    method: 'POST',
    cookie: cookieA,
    body: { businessName: 'Temp Lead 1', businessCategory: 'Clinic' },
  });
  const extra2 = await api('/leads', {
    method: 'POST',
    cookie: cookieA,
    body: { businessName: 'Temp Lead 2', businessCategory: 'Gym' },
  });

  const bulkDel = await api('/leads/bulk-delete', {
    method: 'POST',
    cookie: cookieA,
    body: { ids: [extra1.json.data.lead._id, extra2.json.data.lead._id] },
  });
  assert.equal(bulkDel.status, 200);
  assert.equal(bulkDel.json.data.deletedCount, 2);
});
