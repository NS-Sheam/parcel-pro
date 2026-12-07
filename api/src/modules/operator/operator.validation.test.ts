import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createOperatorSchema,
  listOperatorsQuerySchema,
  updateOperatorStatusSchema,
} from './operator.validation';

test('createOperatorSchema accepts a valid payload and normalises the phone', () => {
  const result = createOperatorSchema.safeParse({
    name: 'Karim Hasan',
    email: 'KARIM@EXAMPLE.COM',
    password: 'TempPass#2026',
    phone: '01812345678',
    branchId: '674e1234567890abcdef1234',
  });

  assert.equal(result.success, true);
  if (result.success) {
    assert.equal(result.data.email, 'karim@example.com');
    assert.equal(result.data.phone, '+8801812345678');
  }
});

test('createOperatorSchema rejects role escalation attempts', () => {
  const result = createOperatorSchema.safeParse({
    name: 'Karim Hasan',
    email: 'karim@example.com',
    password: 'TempPass#2026',
    phone: '01812345678',
    branchId: '674e1234567890abcdef1234',
    role: 'ADMIN',
  });

  assert.equal(result.success, false);
});

test('createOperatorSchema rejects a short password', () => {
  const result = createOperatorSchema.safeParse({
    name: 'Karim Hasan',
    email: 'karim@example.com',
    password: 'short',
    phone: '01812345678',
    branchId: '674e1234567890abcdef1234',
  });

  assert.equal(result.success, false);
});

test('updateOperatorStatusSchema requires a reason for suspension', () => {
  const result = updateOperatorStatusSchema.safeParse({ status: 'SUSPENDED' });
  assert.equal(result.success, false);
});

test('updateOperatorStatusSchema allows reactivation without a reason', () => {
  const result = updateOperatorStatusSchema.safeParse({ status: 'ACTIVE' });
  assert.equal(result.success, true);
});

test('listOperatorsQuerySchema coerces pagination values and applies defaults', () => {
  const result = listOperatorsQuerySchema.safeParse({
    page: '2',
    limit: '10',
    status: 'ACTIVE',
  });

  assert.equal(result.success, true);
  if (result.success) {
    assert.equal(result.data.page, 2);
    assert.equal(result.data.limit, 10);
    assert.equal(result.data.sort, '-createdAt');
  }
});
