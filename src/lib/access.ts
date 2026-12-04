export interface Access {
	isAdmin: boolean;
	isResolver: boolean;
	canApprove: boolean;
}

type Role = 'user' | 'admin' | 'resolver' | 'approver';

export const accessFields: Record<keyof Access, { role: Role; label: string; hint: string }> = {
	isAdmin: { role: 'admin', label: 'Admin', hint: 'Can do everything' },
	isResolver: { role: 'resolver', label: 'Resolver', hint: 'Decides disputed resolutions' },
	canApprove: { role: 'approver', label: 'Approver', hint: 'Approves new markets' }
};

const accessKeys = Object.keys(accessFields) as (keyof Access)[];

export function parseAccess(role: string | null | undefined): Access {
	const roles = new Set(role?.split(','));
	const isAdmin = roles.has(accessFields.isAdmin.role);
	return {
		isAdmin,
		isResolver: isAdmin || roles.has(accessFields.isResolver.role),
		canApprove: isAdmin || roles.has(accessFields.canApprove.role)
	};
}

export function accessRoles(access: Access): Role[] {
	if (access.isAdmin) return [accessFields.isAdmin.role];
	const roles = accessKeys.filter((key) => access[key]).map((key) => accessFields[key].role);
	return roles.length ? roles : ['user'];
}

export const accessLabels = (access: Access) =>
	access.isAdmin
		? [accessFields.isAdmin.label]
		: accessKeys.filter((key) => access[key]).map((key) => accessFields[key].label);
