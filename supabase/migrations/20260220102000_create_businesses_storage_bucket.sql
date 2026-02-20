-- Crear bucket 'businesses' y políticas para que cada usuario administre sus imágenes
INSERT INTO storage.buckets (id, name, public)
VALUES ('businesses', 'businesses', true)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Anyone can upload business images"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'businesses');

CREATE POLICY "Anyone can view business images"
ON storage.objects FOR SELECT
USING (bucket_id = 'businesses');

CREATE POLICY "Users can update their business images"
ON storage.objects FOR UPDATE
USING (bucket_id = 'businesses' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Users can delete their business images"
ON storage.objects FOR DELETE
USING (bucket_id = 'businesses' AND auth.uid()::text = (storage.foldername(name))[1]);
