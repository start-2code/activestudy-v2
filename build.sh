sudo apt update

sudo apt install nginx
sudo apt install -y nodejs
sudo apt install npm
sudo npm install pm2@latest -g
sudo apt install imagemagick graphicsmagick

sudo cp ./nginx-config /etc/nginx/sites-available/default

npm install
npm run build

pm2 start server/server.js --name activestudy
sudo env PATH=$PATH:/usr/bin /usr/local/lib/node_modules/pm2/bin/pm2 startup systemd -u ubuntu --hp /home/ubuntu
pm2 save
