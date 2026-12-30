CREATE TABLE "recovery_codes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"code_hash" text NOT NULL,
	"used_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
DROP INDEX "attendance_student_date_uq";--> statement-breakpoint
ALTER TABLE "attendance" ADD COLUMN "slot_id" uuid;--> statement-breakpoint
ALTER TABLE "attendance" ADD COLUMN "slot_key" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "centres" ADD COLUMN "updated_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "groups" ADD COLUMN "monthly_fee" numeric(12, 2);--> statement-breakpoint
ALTER TABLE "groups" ADD COLUMN "created_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "groups" ADD COLUMN "updated_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "leads" ADD COLUMN "updated_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "payments" ADD COLUMN "amount_paid" numeric(12, 2) DEFAULT '0' NOT NULL;--> statement-breakpoint
-- Backfill : les paiements historiquement soldés (paid_on) sont versés en totalité.
UPDATE "payments" SET "amount_paid" = "amount" WHERE "paid_on" IS NOT NULL;--> statement-breakpoint
ALTER TABLE "payments" ADD COLUMN "month_key" text;--> statement-breakpoint
ALTER TABLE "payments" ADD COLUMN "deleted_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "payments" ADD COLUMN "created_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "payments" ADD COLUMN "updated_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "sessions" ADD COLUMN "last_seen_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "students" ADD COLUMN "parent_name" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "students" ADD COLUMN "parent_phone" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "students" ADD COLUMN "parent_email" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "students" ADD COLUMN "birthdate" date;--> statement-breakpoint
ALTER TABLE "students" ADD COLUMN "archived_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "students" ADD COLUMN "created_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "students" ADD COLUMN "updated_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "teachers" ADD COLUMN "created_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "teachers" ADD COLUMN "updated_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "updated_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "recovery_codes" ADD CONSTRAINT "recovery_codes_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "recovery_codes_user_idx" ON "recovery_codes" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "recovery_codes_hash_uq" ON "recovery_codes" USING btree ("code_hash");--> statement-breakpoint
ALTER TABLE "attendance" ADD CONSTRAINT "attendance_slot_id_slots_id_fk" FOREIGN KEY ("slot_id") REFERENCES "public"."slots"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "attendance_student_date_slot_uq" ON "attendance" USING btree ("student_id","session_date","slot_key");--> statement-breakpoint
-- Déduplication avant index unique : en cas de double-réservation historique
-- sur le même créneau daté, seule la plus ancienne reste active.
UPDATE "leads" SET "status" = 'archive' WHERE "id" IN (
  SELECT "l"."id" FROM "leads" AS "l"
  JOIN "leads" AS "earlier"
    ON "earlier"."centre_id" = "l"."centre_id"
    AND "earlier"."kind" = 'reservation'
    AND "earlier"."status" <> 'archive'
    AND "earlier"."detail"->>'dayDate' = "l"."detail"->>'dayDate'
    AND "earlier"."detail"->>'time' = "l"."detail"->>'time'
    AND ("earlier"."created_at" < "l"."created_at"
      OR ("earlier"."created_at" = "l"."created_at" AND "earlier"."id" < "l"."id"))
  WHERE "l"."kind" = 'reservation' AND "l"."status" <> 'archive'
    AND "l"."detail"->>'dayDate' IS NOT NULL
);--> statement-breakpoint
CREATE UNIQUE INDEX "leads_booking_slot_uq" ON "leads" USING btree ("centre_id",("detail"->>'dayDate'),("detail"->>'time')) WHERE "leads"."kind" = 'reservation' and "leads"."status" <> 'archive' and "leads"."detail"->>'dayDate' is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "payments_student_month_uq" ON "payments" USING btree ("centre_id","student_id","month_key") WHERE "payments"."month_key" is not null;