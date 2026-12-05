ALTER TABLE "responsibility_definitions"
ADD COLUMN "incompatibleDefinitionIds" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
