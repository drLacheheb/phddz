CREATE INDEX "accounts_user_id_idx" ON "accounts" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "course_packs_academic_year_created_idx" ON "course_packs" USING btree ("academic_year","created_at");--> statement-breakpoint
CREATE INDEX "exam_paper_materials_material_idx" ON "exam_paper_materials" USING btree ("material_id");--> statement-breakpoint
CREATE INDEX "exam_papers_university_idx" ON "exam_papers" USING btree ("university_id");--> statement-breakpoint
CREATE INDEX "exam_papers_specialty_idx" ON "exam_papers" USING btree ("specialty_id");--> statement-breakpoint
CREATE INDEX "exam_papers_year_created_idx" ON "exam_papers" USING btree ("year","created_at");--> statement-breakpoint
CREATE INDEX "exam_papers_coeff_idx" ON "exam_papers" USING btree ("coeff");--> statement-breakpoint
CREATE INDEX "sessions_user_id_idx" ON "sessions" USING btree ("user_id");