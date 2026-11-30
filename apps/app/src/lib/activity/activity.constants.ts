// How the Activity's Group view is cut (#551, Justin 2026-11-30): people make hundreds of changes in one sitting, so
// one person's back-to-back work as a single group swallowed a whole page of the Log and Show Older only made it
// bigger. A group now ends at ACTIVITY_GROUP_MOST entries (his "cap it out at 50 things at a time"), and each load of
// the Log reads on until it has ACTIVITY_GROUPS_EACH_LOAD groups, so the page fills and Show Older adds groups.

/** The most entries one group holds: past it, the same person's next entries start a new group. */
export const ACTIVITY_GROUP_MOST = 50;

/** How many groups each load of the Activity Log brings: the first, and every Show Older. */
export const ACTIVITY_GROUPS_EACH_LOAD = 20;
