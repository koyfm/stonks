import { describe, expect, it } from 'vitest';
import { accessLabels, accessRoles, parseAccess } from './access.ts';

describe('access', () => {
	it('parses better-auth role lists', () => {
		expect(parseAccess(null)).toEqual({ isAdmin: false, isResolver: false, canApprove: false });
		expect(parseAccess('user')).toEqual({ isAdmin: false, isResolver: false, canApprove: false });
		expect(parseAccess('resolver,approver')).toEqual({
			isAdmin: false,
			isResolver: true,
			canApprove: true
		});
	});

	it('gives admins every permission', () => {
		expect(parseAccess('admin')).toEqual({ isAdmin: true, isResolver: true, canApprove: true });
		expect(accessRoles({ isAdmin: true, isResolver: false, canApprove: true })).toEqual(['admin']);
		expect(accessLabels(parseAccess('admin'))).toEqual(['Admin']);
	});

	it('stores the roles for the chosen permissions', () => {
		expect(accessRoles({ isAdmin: false, isResolver: false, canApprove: false })).toEqual(['user']);
		expect(accessRoles({ isAdmin: false, isResolver: false, canApprove: true })).toEqual([
			'approver'
		]);
		expect(accessLabels(parseAccess('resolver,approver'))).toEqual(['Resolver', 'Approver']);
	});
});
