# Extension Icons

Chrome requires PNG icons. Convert `icon.svg` to these sizes:

```bash
# Using ImageMagick (brew install imagemagick)
convert -background none icon.svg -resize 16x16 icon16.png
convert -background none icon.svg -resize 48x48 icon48.png
convert -background none icon.svg -resize 128x128 icon128.png

# Or use an online converter like https://svgtopng.com/
```

The extension will work without icons, but will show a generic puzzle piece icon.
