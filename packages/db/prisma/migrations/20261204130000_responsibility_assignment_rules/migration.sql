ALTER TABLE "responsibility_definitions"
ADD COLUMN "assignmentRules" JSONB NOT NULL DEFAULT '{"version":1,"rules":[]}'::jsonb;
