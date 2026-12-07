import assert from 'node:assert/strict';
import test from 'node:test';
import { USER_ROLES } from '../constants/roles';
import { AppError } from '../utils/AppError';
import { authorizeRoles } from './authorizeRoles';

const invoke = (role?: string) => {
  let captured: unknown;

  const req = role ? { user: { role } } : {};
  const res = {};
  const next = (error?: unknown) => {
    captured = error;
  };

  authorizeRoles(USER_ROLES.ADMIN)(
    req as never,
    res as never,
    next as never
  );

  return captured;
};

test('authorizeRoles allows an Admin', () => {
  assert.equal(invoke(USER_ROLES.ADMIN), undefined);
});

test('authorizeRoles rejects an Operator with 403', () => {
  const error = invoke(USER_ROLES.OPERATOR);
  assert.ok(error instanceof AppError);
  assert.equal(error.statusCode, 403);
});

test('authorizeRoles rejects a Customer with 403', () => {
  const error = invoke(USER_ROLES.CUSTOMER);
  assert.ok(error instanceof AppError);
  assert.equal(error.statusCode, 403);
});

test('authorizeRoles rejects an unauthenticated request with 401', () => {
  const error = invoke();
  assert.ok(error instanceof AppError);
  assert.equal(error.statusCode, 401);
});
