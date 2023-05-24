# Active Study

## Prerequisites

Make sure you have [Node.js](https://nodejs.org/en/download) installed by running:

```
node -v
```

Install GraphicsMagick, ImageMagick and (optional) Ghostscript Fonts.

For Windows, follow the instructions on downloads pages:

- [GraphicsMagick downloads](http://www.graphicsmagick.org/download.html)
- [ImageMagick downloads](https://imagemagick.org/script/download.php)
- [Ghostscript Fonts package](https://sourceforge.net/projects/ghostscript/)

For Windows, when you install Ghostscript Fonts, unpack them and put into `C:\Program Files\gs\fonts` or `C:Program Files\gs\gs9.27\fonts`

For macOS, you can use either download pages or Homebrew package manager:

```
brew install imagemagick
brew install graphicsmagick
```

Ghostscript Fonts installation is not required for macOS.

Next, clone the repo, enter the directory and install npm packages

```
git clone git@github.com:start-2code/activestudy.git
cd activestudy
npm install
```

## Development

Run local server

```
npm start
```

Once ready, it will be accessible via http://localhost:3000/
