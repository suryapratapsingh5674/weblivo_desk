import { Lead } from '../models/Lead.js';
import { Project } from '../models/Project.js';

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function globalSearch(owner, queryText) {
  const q = (queryText || '').trim();
  if (!q) {
    return { leads: [], clients: [], projects: [] };
  }

  const safeRegex = new RegExp(escapeRegex(q), 'i');

  const [leads, projects] = await Promise.all([
    Lead.find({
      owner,
      $or: [
        { businessName: safeRegex },
        { contactPerson: safeRegex },
        { businessCategory: safeRegex },
        { email: safeRegex },
        { phoneNumber: safeRegex },
        { location: safeRegex },
      ],
    })
      .sort({ updatedAt: -1 })
      .limit(8)
      .select('businessName businessCategory contactPerson leadStatus estimatedProjectValue'),
    Project.find({
      owner,
      $or: [
        { projectName: safeRegex },
        { clientName: safeRegex },
        { projectType: safeRegex },
        { hostingProvider: safeRegex },
      ],
    })
      .sort({ updatedAt: -1 })
      .limit(8)
      .select('projectName clientName projectStatus agreedPrice remainingAmount deadline'),
  ]);

  // Distinct clients matched across projects and won/contacted leads
  const clientMap = new Map();
  for (const p of projects) {
    if (safeRegex.test(p.clientName)) {
      const key = p.clientName.toLowerCase();
      if (!clientMap.has(key)) {
        clientMap.set(key, {
          name: p.clientName,
          source: 'Project',
          projectId: p._id,
          projectName: p.projectName,
        });
      }
    }
  }
  for (const l of leads) {
    if (safeRegex.test(l.businessName) || safeRegex.test(l.contactPerson || '')) {
      const key = l.businessName.toLowerCase();
      if (!clientMap.has(key)) {
        clientMap.set(key, {
          name: l.businessName,
          contactPerson: l.contactPerson,
          source: 'Lead',
          leadId: l._id,
          leadStatus: l.leadStatus,
        });
      }
    }
  }

  return {
    leads,
    clients: Array.from(clientMap.values()).slice(0, 6),
    projects,
  };
}
