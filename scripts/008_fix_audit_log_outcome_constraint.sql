-- Migration 008: Fix admin_audit_log outcome constraint
-- The original constraint used lowercase values ('success','failure') but
-- the application AUDIT_OUTCOME constants use uppercase ('SUCCESS','FAILURE','PARTIAL').
-- This migration drops the old constraint and adds the correct one.

ALTER TABLE admin_audit_log
  DROP CONSTRAINT IF EXISTS admin_audit_log_outcome_check;

ALTER TABLE admin_audit_log
  ADD CONSTRAINT admin_audit_log_outcome_check
  CHECK (outcome IN ('SUCCESS', 'FAILURE', 'PARTIAL'));

-- Update any existing rows that used the old lowercase values
UPDATE admin_audit_log SET outcome = 'SUCCESS' WHERE outcome = 'success';
UPDATE admin_audit_log SET outcome = 'FAILURE' WHERE outcome = 'failure';
