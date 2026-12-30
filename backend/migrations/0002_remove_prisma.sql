-- Prisma의 마이그레이션 기록 테이블 제거
DROP TABLE IF EXISTS "_prisma_migrations";

-- Prisma가 저장한 날짜(...+00:00)를 Date.toISOString() 형식(...Z)으로 통일
UPDATE "auth" SET "createdAt" = replace("createdAt", '+00:00', 'Z'), "updatedAt" = replace("updatedAt", '+00:00', 'Z');
UPDATE "notes" SET "createdAt" = replace("createdAt", '+00:00', 'Z'), "updatedAt" = replace("updatedAt", '+00:00', 'Z');
UPDATE "tags" SET "createdAt" = replace("createdAt", '+00:00', 'Z');
