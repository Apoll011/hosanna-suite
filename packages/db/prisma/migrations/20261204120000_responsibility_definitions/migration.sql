-- Move responsibility definitions out of organization metadata and clear the
-- legacy event assignment payload. Assignments are rebuilt against definition
-- ids by the client; the old categoryId rows are intentionally discarded.

-- CreateTable
CREATE TABLE "responsibility_definitions" (
    "id" TEXT NOT NULL,
    "orgId" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "icon" TEXT NOT NULL DEFAULT 'mic',
    "color" TEXT NOT NULL DEFAULT 'amber',
    "description" TEXT,
    "instructions" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "teamIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "memberIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "strategy" TEXT NOT NULL DEFAULT 'manual',
    "strategyConfig" JSONB NOT NULL DEFAULT '{}',
    "archivedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "responsibility_definitions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "responsibility_definitions_orgId_archivedAt_sortOrder_idx" ON "responsibility_definitions"("orgId", "archivedAt", "sortOrder");

-- AddForeignKey
ALTER TABLE "responsibility_definitions" ADD CONSTRAINT "responsibility_definitions_orgId_fkey" FOREIGN KEY ("orgId") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Backfill from the legacy metadata key, preserving array order.
WITH legacy AS (
    SELECT
        o."id" AS org_id,
        o."metadata"::jsonb #> '{settings,agenda,responsibilityCategories}' AS categories
    FROM "organization" o
    WHERE o."metadata" IS NOT NULL
      AND jsonb_typeof(o."metadata"::jsonb #> '{settings,agenda,responsibilityCategories}') = 'array'
      AND jsonb_array_length(o."metadata"::jsonb #> '{settings,agenda,responsibilityCategories}') > 0
)
INSERT INTO "responsibility_definitions" (
    "id",
    "orgId",
    "label",
    "icon",
    "color",
    "sortOrder",
    "teamIds",
    "memberIds",
    "strategy",
    "strategyConfig",
    "createdAt",
    "updatedAt"
)
SELECT
    gen_random_uuid()::text,
    legacy.org_id,
    COALESCE(NULLIF(trim(item.value ->> 'label'), ''), 'Responsibility'),
    COALESCE(NULLIF(trim(item.value ->> 'icon'), ''), 'mic'),
    COALESCE(NULLIF(trim(item.value ->> 'color'), ''), 'amber'),
    (item.ordinality - 1)::integer,
    ARRAY[]::TEXT[],
    ARRAY[]::TEXT[],
    'manual',
    '{}'::jsonb,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
FROM legacy
CROSS JOIN LATERAL jsonb_array_elements(legacy.categories) WITH ORDINALITY AS item(value, ordinality);

-- Seed locale defaults for organizations that had no legacy definitions.
-- The literals mirror packages/auth/src/authorization/responsibilities.ts;
-- packages/auth/test/responsibilitiesMigration.test.ts asserts parity.
WITH default_sets AS (
    SELECT * FROM (VALUES
        ('pt-PT', '[
            {"label":"Líder do Culto","icon":"mic","color":"amber"},
            {"label":"Músicos","icon":"music","color":"violet"},
            {"label":"Som","icon":"volume","color":"sky"},
            {"label":"Iluminação","icon":"light","color":"rose"},
            {"label":"Projeção","icon":"monitor","color":"cyan"},
            {"label":"Pregador","icon":"book","color":"indigo"},
            {"label":"Boas-vindas","icon":"heart","color":"emerald"}
        ]'::jsonb),
        ('en', '[
            {"label":"Worship Leader","icon":"mic","color":"amber"},
            {"label":"Musicians","icon":"music","color":"violet"},
            {"label":"Sound","icon":"volume","color":"sky"},
            {"label":"Lighting","icon":"light","color":"rose"},
            {"label":"Projection","icon":"monitor","color":"cyan"},
            {"label":"Preacher","icon":"book","color":"indigo"},
            {"label":"Welcome Team","icon":"heart","color":"emerald"}
        ]'::jsonb),
        ('es', '[
            {"label":"Líder de Alabanza","icon":"mic","color":"amber"},
            {"label":"Músicos","icon":"music","color":"violet"},
            {"label":"Sonido","icon":"volume","color":"sky"},
            {"label":"Iluminación","icon":"light","color":"rose"},
            {"label":"Proyección","icon":"monitor","color":"cyan"},
            {"label":"Predicador","icon":"book","color":"indigo"},
            {"label":"Bienvenida","icon":"heart","color":"emerald"}
        ]'::jsonb)
    ) AS t(locale, items)
),
org_locale AS (
    SELECT
        o."id" AS org_id,
        CASE
            WHEN lower(coalesce(
                o."metadata"::jsonb #>> '{settings,general,locale}',
                o."metadata"::jsonb #>> '{locale}',
                ''
            )) LIKE 'en%' THEN 'en'
            WHEN lower(coalesce(
                o."metadata"::jsonb #>> '{settings,general,locale}',
                o."metadata"::jsonb #>> '{locale}',
                ''
            )) LIKE 'es%' THEN 'es'
            ELSE 'pt-PT'
        END AS locale
    FROM "organization" o
    WHERE NOT EXISTS (
        SELECT 1 FROM "responsibility_definitions" d WHERE d."orgId" = o."id"
    )
)
INSERT INTO "responsibility_definitions" (
    "id",
    "orgId",
    "label",
    "icon",
    "color",
    "sortOrder",
    "teamIds",
    "memberIds",
    "strategy",
    "strategyConfig",
    "createdAt",
    "updatedAt"
)
SELECT
    gen_random_uuid()::text,
    org_locale.org_id,
    item.value ->> 'label',
    item.value ->> 'icon',
    item.value ->> 'color',
    (item.ordinality - 1)::integer,
    ARRAY[]::TEXT[],
    ARRAY[]::TEXT[],
    'manual',
    '{}'::jsonb,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
FROM org_locale
JOIN default_sets ON default_sets.locale = org_locale.locale
CROSS JOIN LATERAL jsonb_array_elements(default_sets.items) WITH ORDINALITY AS item(value, ordinality);

-- Legacy assignments reference category slugs that no longer exist as ids.
UPDATE "agenda_events"
SET "responsibilities" = '[]'::jsonb
WHERE "responsibilities" <> '[]'::jsonb;

-- Strip the definitions key. It was the only key under settings.agenda, so the
-- empty parent object is removed as well.
UPDATE "organization"
SET "metadata" = (
    CASE
        WHEN (("metadata"::jsonb #- '{settings,agenda,responsibilityCategories}') #> '{settings,agenda}') = '{}'::jsonb
        THEN (("metadata"::jsonb #- '{settings,agenda,responsibilityCategories}') #- '{settings,agenda}')::text
        ELSE ("metadata"::jsonb #- '{settings,agenda,responsibilityCategories}')::text
    END
)
WHERE "metadata" IS NOT NULL
  AND ("metadata"::jsonb #> '{settings,agenda,responsibilityCategories}') IS NOT NULL;
