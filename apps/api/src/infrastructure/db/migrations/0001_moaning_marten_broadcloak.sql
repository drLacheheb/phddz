CREATE TABLE "course_packs" (
	"id" text PRIMARY KEY NOT NULL,
	"university_id" text NOT NULL,
	"material_id" text NOT NULL,
	"semester" text NOT NULL,
	"academic_year" text NOT NULL,
	"language" text NOT NULL,
	"track" text,
	"created_at" timestamp NOT NULL,
	"updated_at" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "course_sheets" (
	"id" text PRIMARY KEY NOT NULL,
	"course_pack_id" text NOT NULL,
	"category" text NOT NULL,
	"title" text NOT NULL,
	"display_order" integer NOT NULL,
	"storage_key" text NOT NULL,
	"file_size_bytes" integer NOT NULL,
	"created_at" timestamp NOT NULL,
	"updated_at" timestamp NOT NULL,
	CONSTRAINT "course_sheets_storage_key_unique" UNIQUE("storage_key")
);
--> statement-breakpoint
ALTER TABLE "course_packs" ADD CONSTRAINT "course_packs_university_id_universities_id_fk" FOREIGN KEY ("university_id") REFERENCES "public"."universities"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "course_packs" ADD CONSTRAINT "course_packs_material_id_materials_id_fk" FOREIGN KEY ("material_id") REFERENCES "public"."materials"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "course_sheets" ADD CONSTRAINT "course_sheets_course_pack_id_course_packs_id_fk" FOREIGN KEY ("course_pack_id") REFERENCES "public"."course_packs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "course_packs_university_idx" ON "course_packs" USING btree ("university_id");--> statement-breakpoint
CREATE INDEX "course_packs_material_idx" ON "course_packs" USING btree ("material_id");--> statement-breakpoint
CREATE INDEX "course_packs_semester_idx" ON "course_packs" USING btree ("semester");--> statement-breakpoint
CREATE INDEX "course_sheets_pack_category_order_idx" ON "course_sheets" USING btree ("course_pack_id","category","display_order");