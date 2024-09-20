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
brew install imagemagick graphicsmagick
```

Ghostscript Fonts installation is not required for macOS.

Next, clone the repo, enter the directory and install npm packages

```
git clone git@github.com:start-2code/activestudy.git
cd activestudy
npm install --force
```

## Development

Run local server

```
npm start
```

Once ready, it will be accessible via http://localhost:3000/

## Disable 'teacher' role

To disable 'teacher' role and PDF-uploads you can go to [config.json](server/config.json) file and set `"disable_teacher": true`

## AWS EC2 Instance Deployment

- Login to your EC2 via ssh
- Make sure you generated ssh-key inside your instance under `~/.ssh/`

- Activate ssh-agent and add the key
  ```
  eval `ssh-agent -s`
  ssh-add ~/.ssh/pockey
  ```
  Enter your key password, when prompted

- When inside EC2 instance, clone the repo and run build script
  ```
  git clone git@github.com:start-2code/activestudy.git && cd activestudy/
  ./build.sh
  ```

## AWS EC2 Instance Refresh

- Login to your EC2 via ssh
- When inside EC2 instance, go to repo directory, pull changes and run refresh script
  ```
  cd activestudy/
  git pull
  ./refresh.sh
  ```
