# Moving images to Supabase Storage later

The seed keeps the existing local paths (`assets/images/...`) in `image_url` so the static site keeps working unchanged.

When you are ready to centralise images:

1. In Supabase Dashboard, open **Storage** and create a public bucket named `food-images`.
2. Upload the files from `aurelia-website/assets/images/` into that bucket, keeping their filenames.
3. Replace each `image_url` value with its public URL:

   ```text
   https://mpmcyzlsyzbgpopoegoe.supabase.co/storage/v1/object/public/food-images/<filename>.webp
   ```

4. Re-run `node scripts/generate-seed.mjs` only if you want to regenerate from local data again — it will overwrite the Storage URLs with local paths, so edit the seed after generation or update the data files first.

No service-role key or secret key is needed for read-only public storage. Do not put one in `NEXT_PUBLIC_*` variables or in browser code.
