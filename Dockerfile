FROM nginx:alpine

# Nginx'in varsayılan statik dosya dizinine tüm projeyi kopyalıyoruz
COPY . /usr/share/nginx/html/

# 80 portunu dışarı açıyoruz
EXPOSE 80

# Nginx'i başlat
CMD ["nginx", "-g", "daemon off;"]
