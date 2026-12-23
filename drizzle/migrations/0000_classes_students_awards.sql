CREATE OR REPLACE FUNCTION public.gen_class_code()
RETURNS text LANGUAGE plpgsql VOLATILE SET search_path = public AS $$
DECLARE
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  result text := '';
BEGIN
  FOR i IN 1..6 LOOP
    result := result || substr(alphabet, 1 + floor(random() * 32)::int, 1);
  END LOOP;
  RETURN result;
END $$;

CREATE TABLE public.classes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id uuid NOT NULL,
  name text NOT NULL,
  code text NOT NULL UNIQUE DEFAULT public.gen_class_code(),
  lesson_overrides jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX classes_teacher_id_idx ON public.classes (teacher_id, created_at DESC);

CREATE TABLE public.students (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  class_id uuid NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  nickname text NOT NULL,
  points integer NOT NULL DEFAULT 0,
  streak_days integer NOT NULL DEFAULT 0,
  hints integer NOT NULL DEFAULT 0,
  lesson_progress jsonb NOT NULL DEFAULT '{}'::jsonb,
  badges text[] NOT NULL DEFAULT '{}',
  last_active_date date,
  last_seen_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX students_class_nickname_idx ON public.students (class_id, lower(nickname));

CREATE TABLE public.student_credentials (
  student_id uuid PRIMARY KEY REFERENCES public.students(id) ON DELETE CASCADE,
  pin_salt text NOT NULL,
  pin_hash text NOT NULL
);

CREATE TABLE public.student_awards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  class_id uuid NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  teacher_id uuid NOT NULL,
  kind text NOT NULL DEFAULT 'award',
  points integer NOT NULL DEFAULT 0,
  badge_name text,
  message text,
  seen_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX student_awards_student_idx ON public.student_awards (student_id, created_at DESC);
CREATE INDEX student_awards_class_idx ON public.student_awards (class_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.classes TO authenticated;
GRANT SELECT, UPDATE, DELETE ON public.students TO authenticated;
GRANT SELECT, INSERT ON public.student_awards TO authenticated;
GRANT ALL ON public.classes, public.students, public.student_credentials, public.student_awards TO service_role;

ALTER TABLE public.classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_credentials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_awards ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Teachers read own classes" ON public.classes
  FOR SELECT TO authenticated USING (teacher_id = (select auth.uid()));
CREATE POLICY "Teachers create own classes" ON public.classes
  FOR INSERT TO authenticated WITH CHECK (teacher_id = (select auth.uid()));
CREATE POLICY "Teachers update own classes" ON public.classes
  FOR UPDATE TO authenticated USING (teacher_id = (select auth.uid())) WITH CHECK (teacher_id = (select auth.uid()));
CREATE POLICY "Teachers delete own classes" ON public.classes
  FOR DELETE TO authenticated USING (teacher_id = (select auth.uid()));

CREATE POLICY "Teachers read students of own classes" ON public.students
  FOR SELECT TO authenticated
  USING (class_id IN (SELECT id FROM public.classes WHERE teacher_id = (select auth.uid())));
CREATE POLICY "Teachers update students of own classes" ON public.students
  FOR UPDATE TO authenticated
  USING (class_id IN (SELECT id FROM public.classes WHERE teacher_id = (select auth.uid())))
  WITH CHECK (class_id IN (SELECT id FROM public.classes WHERE teacher_id = (select auth.uid())));
CREATE POLICY "Teachers remove students of own classes" ON public.students
  FOR DELETE TO authenticated
  USING (class_id IN (SELECT id FROM public.classes WHERE teacher_id = (select auth.uid())));

CREATE POLICY "Teachers read awards of own classes" ON public.student_awards
  FOR SELECT TO authenticated
  USING (class_id IN (SELECT id FROM public.classes WHERE teacher_id = (select auth.uid())));
CREATE POLICY "Teachers give awards in own classes" ON public.student_awards
  FOR INSERT TO authenticated
  WITH CHECK (
    teacher_id = (select auth.uid())
    AND class_id IN (SELECT id FROM public.classes WHERE teacher_id = (select auth.uid()))
  );

-- Runs as the calling teacher: row-level security decides which students it can touch.
CREATE OR REPLACE FUNCTION public.award_students(
  _student_ids uuid[],
  _points integer,
  _badge text,
  _message text,
  _kind text
) RETURNS integer
LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE
  v_id uuid;
  v_class uuid;
  v_count integer := 0;
  v_badge text := nullif(btrim(coalesce(_badge, '')), '');
  v_message text := nullif(btrim(coalesce(_message, '')), '');
BEGIN
  IF _kind NOT IN ('award', 'adjust') THEN RAISE EXCEPTION 'invalid kind'; END IF;
  IF _points < -100000 OR _points > 100000 THEN RAISE EXCEPTION 'points out of range'; END IF;
  IF _kind = 'award' AND _points < 0 THEN RAISE EXCEPTION 'award cannot be negative'; END IF;
  IF length(coalesce(v_badge, '')) > 40 OR length(coalesce(v_message, '')) > 300 THEN
    RAISE EXCEPTION 'text too long';
  END IF;
  FOREACH v_id IN ARRAY _student_ids LOOP
    UPDATE public.students
      SET points = greatest(0, points + _points),
          badges = CASE WHEN v_badge IS NOT NULL AND NOT (v_badge = ANY (badges))
                        THEN array_append(badges, v_badge) ELSE badges END
      WHERE id = v_id
      RETURNING class_id INTO v_class;
    IF FOUND THEN
      INSERT INTO public.student_awards (student_id, class_id, teacher_id, kind, points, badge_name, message)
      VALUES (v_id, v_class, auth.uid(), _kind, _points, v_badge, v_message);
      v_count := v_count + 1;
    END IF;
  END LOOP;
  RETURN v_count;
END $$;

REVOKE EXECUTE ON FUNCTION public.award_students(uuid[], integer, text, text, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.award_students(uuid[], integer, text, text, text) TO authenticated, service_role;
REVOKE EXECUTE ON FUNCTION public.gen_class_code() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.gen_class_code() TO authenticated, service_role;