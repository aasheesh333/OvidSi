// Who has Pro for an invitation (contract section 8).

import { resolveTemplate } from './engine.js';

/** unlockedTemplateIds may still hold ids of the old app, so both are compared as today's template. */
export function hasPro({ invitation, user, templateId }) {
  if (invitation.paid === true || user?.proActive === true) return true;
  const current = (id) => resolveTemplate(id)?.id ?? id;
  const unlocked = Array.isArray(user?.unlockedTemplateIds) ? user.unlockedTemplateIds : [];
  return unlocked.some((id) => id === templateId || current(id) === current(templateId));
}
