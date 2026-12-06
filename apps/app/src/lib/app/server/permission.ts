// The one permission check (#182; ADR 0003 and its 2026-11-12 amendment): who may do what to which row. It is the
// only place these rules live. The save command (#183) asks it once for every row change in a batch, before it
// applies the change through the claims helper; Row Level Security is the net behind it.
//
// - A Guest may do nothing.
// - Manager and Team may change everything in their organization except: a member, a Team record's role, the
//   Archived status, and deleting a project that is not their own Draft.
// - A Manager may also change the organization, its details and its disclaimer points (#184, #303); Team may not.
// - Only an Admin changes the Help text of the inputs (#299).
// - An Admin sees the whole Activity (#306): who signed in, and every change; anyone else on the staff sees only what
//   is theirs (#403, `checkActivity`).
// - The email domain, which decides who joins as staff, is set in the database only.
// - An Admin (and the Super admin) may do all of it.
// - Nobody demotes or removes the Super admin or the organization's last Admin.
// - Access grants are never changed from the app.
// - A Sent, Complete or Archived project refuses every change to it or to its contents but a change of status.
//
// It is pure: the save command reads what it needs (the row as it is, its project, the admins) and passes it in.
// Tables are named as in the database; columns by their Drizzle names (`createdBy`, not `created_by`). A table with
// no rule of its own below is an ordinary organization table that staff may change; a new table needs an entry in
// `TABLE_RULES` only when it has a rule of its own.
import type { OperationType, RowValuesType, TableNameType } from '#lib/app/rows/rows.schema.js';
import type { ActorType } from './db/claims';
import type { StatusType } from './db/project.schema';

/** The tables the check rules on: every table that saves, and the memberships and grants that never do. */
export type CheckedTableType = TableNameType | 'member' | 'access_grant';

export type ChangeType = {
	/** The table, as named in the database: `customer`, `team`, `project`. */
	table: CheckedTableType;
	/** `put` makes or changes the row; `delete` sends it to the Trash. */
	operation: OperationType;
	/** The columns a put sets. */
	columns?: readonly string[];
	/** What a put sets them to. */
	values?: RowValuesType;
	/** The row as it is now; absent for a new row. */
	row?: RowValuesType;
	/** The project the row belongs to (for the project table, the project itself), as it is now. */
	project?: { status: string; createdBy?: string | null; isDeleted?: boolean };
	/** For a member or Team record: whether it is the Super admin's. */
	isSuperAdmin?: boolean;
	/** For a member or Team record: how many Admins the organization has now. */
	adminCount?: number;
};

export type VerdictType = { isAllowed: true } | { isAllowed: false; reason: string };

type RuleType = (actor: ActorType, change: ChangeType) => string | undefined;

export const FROZEN_STATUSES: readonly StatusType[] = ['Sent', 'Complete', 'Archived'];

/** Whether a project in this status is frozen: Sent, Complete or Archived. */
export function isFrozen(status: string) {
	return (FROZEN_STATUSES as readonly string[]).includes(status);
}

/** The project columns a frozen project still takes. */
export const STATUS_COLUMNS = ['status', 'statusBeforeSent'];

const REASONS = {
	guest: 'You are waiting for access. An Admin of the organization can let you in.',
	otherOrganization: 'That belongs to another organization.',
	grant: 'Access grants are kept in the database only.',
	organization: 'Only an Admin or a Manager can change the organization.',
	emailDomain: 'The email domain is set in the database only.',
	organizationDelete: 'An organization cannot be deleted from the app.',
	organizationCreate: 'An organization cannot be made from the app.',
	member: 'Only an Admin can change who is in the organization.',
	help: 'Only an Admin can change the help text.',
	pin: 'A pin is only its owner’s.',
	seen: 'What someone has seen is only theirs.',
	signature: 'Only an Admin can open someone else’s email signature.',
	mailbox: 'Only an Admin can open a shared mailbox’s email signature.',
	campaign: 'Only an Admin can change the company banner and the campaigns.',
	role: 'Only an Admin can change a Team role.',
	teamEmail:
		'Only an Admin can change the email of an Admin’s or Manager’s Team record before they sign in.',
	superAdmin: 'The Super admin is always an Admin.',
	lastAdmin: 'The organization must keep at least one Admin.',
	archived: 'Only an Admin can archive a project or bring it back.',
	deleteProject: 'Only an Admin can delete a project that is not your own Draft.',
	trashed: 'Someone moved this project to the Trash, so it cannot change.',
	frozen: (status: string) =>
		`This project is ${status}, so only its status can change. Change its status to edit it.`
};

function isAdmin(actor: ActorType) {
	return actor.isSuperAdmin || actor.role === 'admin';
}

function isManagerOrAdmin(actor: ActorType) {
	return isAdmin(actor) || actor.role === 'manager';
}

function touches(change: ChangeType, column: string) {
	return change.operation === 'put' && (change.columns ?? []).includes(column);
}

// Demoting or removing an Admin: never the Super admin, never the last Admin. Counts unknown count as one.
const keepAdmins: RuleType = (_actor, change) => {
	if (change.row?.role !== 'admin') return undefined;
	const isLeaving =
		change.operation === 'delete' || (touches(change, 'role') && change.values?.role !== 'admin');
	if (!isLeaving) return undefined;
	if (change.isSuperAdmin) return REASONS.superAdmin;
	if ((change.adminCount ?? 1) <= 1) return REASONS.lastAdmin;
	return undefined;
};

const adminsOnly =
	(reason: string): RuleType =>
	(actor) =>
		isAdmin(actor) ? undefined : reason;

// The organization, its details and its disclaimer points: a Manager changes them too (#303).
const managersAndAdminsOnly =
	(reason: string): RuleType =>
	(actor) =>
		isManagerOrAdmin(actor) ? undefined : reason;

const TABLE_RULES: Partial<Record<CheckedTableType, RuleType[]>> = {
	access_grant: [() => REASONS.grant],
	organization: [
		(_actor, change) => (change.operation === 'delete' ? REASONS.organizationDelete : undefined),
		(_actor, change) =>
			change.operation === 'put' && !change.row ? REASONS.organizationCreate : undefined,
		managersAndAdminsOnly(REASONS.organization)
	],
	organization_details: [
		managersAndAdminsOnly(REASONS.organization),
		(_actor, change) => (touches(change, 'emailDomain') ? REASONS.emailDomain : undefined)
	],
	// The disclaimer's points are the organization's wording (#184).
	disclaimer_point: [managersAndAdminsOnly(REASONS.organization)],
	// The Help text of every input (#299).
	help_text: [adminsOnly(REASONS.help)],
	// The menu's pins (#346): each person's own, whatever their role. The server sets whose a new one is.
	pinned: [
		(actor, change) => (change.row && change.row.userId !== actor.userId ? REASONS.pin : undefined)
	],
	// What each person has seen (#403): their own, whatever their role. The server sets whose a new one is.
	seen: [
		(actor, change) => (change.row && change.row.userId !== actor.userId ? REASONS.seen : undefined)
	],
	member: [adminsOnly(REASONS.member), keepAdmins],
	// Team records (#185): staff edit them, but only an Admin changes a role, and an Admin stays one. Staff may add a
	// record with the Team role. A record nobody has signed in as yet hands its role to whoever signs in with its
	// email, so only an Admin moves the email of one with a role above Team.
	team: [
		(actor, change) => {
			if (!touches(change, 'role') || isAdmin(actor)) return undefined;
			const isNewTeam = !change.row && change.values?.role === 'team';
			return isNewTeam ? undefined : REASONS.role;
		},
		(actor, change) => {
			if (!touches(change, 'email') || isAdmin(actor) || !change.row) return undefined;
			const isUnclaimed = !change.row.userId && change.row.role !== 'team';
			return isUnclaimed ? REASONS.teamEmail : undefined;
		},
		keepAdmins
	],
	// Projects (#186).
	project: [
		(actor, change) => {
			if (isAdmin(actor) || !touches(change, 'status')) return undefined;
			const isArchiving = change.values?.status === 'Archived' || change.row?.status === 'Archived';
			return isArchiving ? REASONS.archived : undefined;
		},
		(actor, change) => {
			if (change.operation !== 'delete' || isAdmin(actor)) return undefined;
			const isOwnDraft = change.row?.status === 'Draft' && change.row?.createdBy === actor.userId;
			return isOwnDraft ? undefined : REASONS.deleteProject;
		}
	]
};

// A project someone moved to the Trash takes no more changes (#186): the User is told, not silently saved into it.
const keepTrash: RuleType = (_actor, change) =>
	change.project?.isDeleted && change.operation === 'put' ? REASONS.trashed : undefined;

// A Sent, Complete or Archived project takes nothing but a change of its own status.
const keepFrozen: RuleType = (_actor, change) => {
	const status = change.project?.status;
	if (!status || !isFrozen(status)) return undefined;
	// Deleting the project itself is the delete rule's to decide (an Admin deletes any project).
	if (change.table === 'project' && change.operation === 'delete') return undefined;
	const isStatusChange =
		change.table === 'project' &&
		change.operation === 'put' &&
		(change.columns ?? []).length > 0 &&
		(change.columns ?? []).every((column) => STATUS_COLUMNS.includes(column));
	return isStatusChange ? undefined : REASONS.frozen(status);
};

function isOtherOrganization(actor: ActorType, change: ChangeType) {
	for (const row of [change.row, change.values]) {
		const organizationId =
			change.table === 'organization' ? row?.id : (row?.organizationId ?? undefined);
		if (organizationId !== undefined && organizationId !== actor.organizationId) return true;
	}
	return false;
}

export function checkPermission(actor: ActorType, change: ChangeType): VerdictType {
	if (!actor.organizationId) return { isAllowed: false, reason: REASONS.guest };
	if (isOtherOrganization(actor, change)) {
		return { isAllowed: false, reason: REASONS.otherOrganization };
	}
	for (const rule of [...(TABLE_RULES[change.table] ?? []), keepTrash, keepFrozen]) {
		const reason = rule(actor, change);
		if (reason) return { isAllowed: false, reason };
	}
	return { isAllowed: true };
}

/** How much of the Activity someone may see: the whole organization's (`isWhole`), or only what is theirs. */
export type ActivityVerdictType =
	| { isAllowed: true; isWhole: boolean }
	| { isAllowed: false; reason: string };

/**
 * Whether `actor` may see the Activity, and how much (#306; #403, Justin, 2026-11-28: "the activity log should only
 * show activity that they are privy to"): an Admin, the Super admin among them, the whole organization's; anyone else
 * on the staff only what is theirs.
 */
export function checkActivity(actor: ActorType): ActivityVerdictType {
	if (!actor.organizationId) return { isAllowed: false, reason: REASONS.guest };
	return { isAllowed: true, isWhole: isAdmin(actor) };
}

/** Whether `actor` may read the bell's Notifications (#403): anyone in an organization reads their own. */
export function checkNotifications(actor: ActorType): VerdictType {
	return actor.organizationId ? { isAllowed: true } : { isAllowed: false, reason: REASONS.guest };
}

/**
 * Whether `actor` may open an email signature (#354): their own, from the Team record they are tied to, for anyone on
 * the staff; anyone else's and the shared mailboxes' for an Admin.
 */
export function checkSignature(
	actor: ActorType,
	asked: { isOwn: boolean; isMailbox?: boolean }
): VerdictType {
	if (!actor.organizationId) return { isAllowed: false, reason: REASONS.guest };
	if (isAdmin(actor)) return { isAllowed: true };
	if (asked.isMailbox) return { isAllowed: false, reason: REASONS.mailbox };
	return asked.isOwn ? { isAllowed: true } : { isAllowed: false, reason: REASONS.signature };
}

/**
 * Whether `actor` may see and change the company banner and the Campaigns (#606): an Admin alone, whichever
 * signature they are changed from, their own included.
 */
export function checkCampaign(actor: ActorType): VerdictType {
	if (!actor.organizationId) return { isAllowed: false, reason: REASONS.guest };
	return isAdmin(actor) ? { isAllowed: true } : { isAllowed: false, reason: REASONS.campaign };
}
