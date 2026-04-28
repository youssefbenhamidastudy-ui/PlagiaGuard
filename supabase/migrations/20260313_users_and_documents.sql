-- Table users (profils liés à auth.users de Supabase)
CREATE TABLE public.profiles (
  id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
  email TEXT NOT NULL,
  display_name TEXT,
  plan TEXT NOT NULL DEFAULT 'free' CHECK (plan IN ('free', 'pro')),
  analyses_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view own profile" ON public.profiles FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Users can update own profile" ON public.profiles FOR UPDATE USING (auth.uid() = id);
CREATE POLICY "Users can insert own profile" ON public.profiles FOR INSERT WITH CHECK (auth.uid() = id);

-- Trigger pour créer un profil automatiquement à l'inscription
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $$
BEGIN
  INSERT INTO public.profiles (id, email, display_name)
  VALUES (new.id, new.email, split_part(new.email, '@', 1));
  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Lier les analyses aux users
ALTER TABLE public.analyses ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS analyses_user_id_idx ON public.analyses(user_id);

-- Table documents de référence
CREATE TABLE public.documents_reference (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  title TEXT NOT NULL,
  author TEXT,
  source_url TEXT,
  content TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'general' CHECK (category IN ('litterature', 'academic', 'news', 'wikipedia', 'general')),
  language TEXT NOT NULL DEFAULT 'fr',
  added_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.documents_reference ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read reference docs" ON public.documents_reference FOR SELECT USING (true);
CREATE POLICY "Authenticated users can insert" ON public.documents_reference FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);

-- Quelques documents de référence exemples
INSERT INTO public.documents_reference (title, author, content, category, language) VALUES
('Déclaration des droits de l''homme', 'Assemblée nationale', 'Les représentants du Peuple Français, constitués en Assemblée Nationale, considérant que l''ignorance, l''oubli ou le mépris des droits de l''Homme sont les seules causes des malheurs publics et de la corruption des Gouvernements, ont résolu d''exposer, dans une Déclaration solennelle, les droits naturels, inaliénables et sacrés de l''Homme.', 'academic', 'fr'),
('Le Petit Prince - extrait', 'Antoine de Saint-Exupéry', 'On ne voit bien qu''avec le cœur. L''essentiel est invisible pour les yeux. C''est le temps que tu as perdu pour ta rose qui fait ta rose si importante.', 'litterature', 'fr'),
('Wikipedia - Intelligence artificielle', 'Collectif', 'L''intelligence artificielle est un ensemble de théories et de techniques développant des programmes informatiques complexes capables de simuler certains traits de l''intelligence humaine. Elle regroupe un ensemble de théories et de techniques mises en œuvre en vue de réaliser des machines capables de simuler l''intelligence.', 'wikipedia', 'fr');
