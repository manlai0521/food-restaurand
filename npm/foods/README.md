# Хоолны захиалгын сайт

Сервер (Node 22.13 буюу түүнээс шинэ):

```
cd npm/server
npm install
npm start
```

Өгөгдөл SQLite-ийн `npm/server/data/food.db` файлд хадгалагдана. Файлыг сервер анх асахдаа өөрөө үүсгэж, цэсээр дүүргэнэ. Нөөцлөхдөө серверээ зогсоогоод `data`, `uploads` хавтсыг хуулна. Vercel зэрэг байнгын дискгүй хост дээр энэ файл алга болно.

Сайт:

```
cd npm/foods
npm install
npm run web
```

## Утаснаасаа үзэх

Компьютер, утас хоёр нэг Wi-Fi-д холбогдсон байна. Серверээ `npm start`-ын оронд ингэж асаана:

```
npm run start:lan
```

Дэлгэц дээр гарсан `http://192.168.…:19006` хаягийг утасныхаа хөтчөөр нээнэ. Windows галт хана асуувал зөвхөн хувийн сүлжээнд (Private) зөвшөөрнө. Энэ үед ижил Wi-Fi дахь бусад хүн ч сайтыг нээж чадах тул зөвхөн итгэлтэй сүлжээнд ашиглаарай. Шифрлэлтгүй холболт учир нийтийн Wi-Fi дээр админаар нэвтэрч болохгүй.

## Vercel

Репогийн `vercel.json` бүх тохиргоог агуулна. Vercel дээр **Create New → Project** гэж ороод энэ репог сонгож, Root Directory-г `./` хэвээр үлдээгээд **Deploy** дарна. Үүнээс хойш `main` салбар шинэчлэгдэх бүрд сайт өөрөө шинэчлэгдэнэ.

### Захиалга, админыг онлайн болгох

Мэдээллийн сан холбогдоогүй үед сайт зөвхөн жишээ цэс, хоолны хуудас, сагс харуулж, бусад хэсэг хаалттай гэдгийг хэлнэ. Холбоход:

1. Vercel-ийн **Integrations → Browse Marketplace** хэсгээс **Turso Cloud**-ыг суулгаж, үнэгүй багцаар сан үүсгээд энэ төсөлтэй холбоно. Бүс сонгуулбал Токио (функц нь тэнд ажиллана). Түлхүүрүүд өөрөө орно.
2. Төслийн **Settings → Environment Variables** дээр `ADMIN_SETUP_CODE` нэртэй, өөрийн зохиосон 12-оос дээш тэмдэгт, таахад хэцүү код нэмнэ. Кодыг репод, чатад бичихгүй.
3. **Deployments** дээр сүүлийн хувилбарыг **Redeploy** хийнэ.
4. Сайтын `/setup` хаягаар орж, кодоороо админаа үүсгэнэ. Код нэг л удаа ажиллана. Нууц үгээ мартвал шинэ код тавьж, Redeploy хийгээд дахин үүсгэнэ.

Хоолны зураг санд хадгалагдана. Картын туршилтын хуудас онлайнд гарахгүй. Код: `api/index.mjs`, `npm/server/online.js`.

### QPay төлбөр (туршилтын орчин)

QPay-ээс `client_id`, `client_secret`, `invoice_code` гурвыг авна. Захиалга хадгалах Turso сан холбогдсон байх ёстой.

1. Vercel-ийн **Settings → Environment Variables** дээр `QPAY_CLIENT_ID`, `QPAY_CLIENT_SECRET`, `QPAY_INVOICE_CODE` нэмнэ. Утгыг нь репод, чатад бичихгүй.
2. **Redeploy** хийнэ. Гурвын аль нэг нь дутуу бол өмнөх шигээ тогтмол QR гарч, төлбөрийг ажилтан шалгана.

Анхнаасаа туршилтын `https://merchant-sandbox.qpay.mn` руу ханддаг: төлбөрийн хуудас, админд «туршилт» гэж бичнэ, жинхэнэ мөнгө шилжихгүй. Жинхэнэ төлбөрт шилжихдээ гэрээний мэдээллээ оруулж, `QPAY_URL`-д `https://merchant.qpay.mn` өгнө.

Төлөгдмөгц QPay `/api/qpay/callback/…` хаягийг дуудна. Сервер түүнд итгэхгүй, төлбөрийг QPay-ээс өөрөөс нь шалгаж байж «Төлбөр орсон» гэж тэмдэглэнэ. PC дээр callback ирэх нийтийн хаяг байхгүй тул зочин **Төлбөр шалгах** дарна. Код: `npm/server/qpay.js`, `npm/foods/src/pages/pay.jsx`.

## Утасны нүүрэнд апп шиг нэмэх

Онлайн хаягаа утсаараа нээгээд:

- iPhone: Safari дээр **Share → Add to Home Screen**.
- Android: Chrome-ын цэснээс **Install app** эсвэл **Add to Home screen**.

Дүрс, нэр, өнгө нь `web/manifest.json`, `web/index.html` дотор байна.

## Админ

Хоол нэмэх, засах, устгах, админ хуудсууд зөвхөн админд нээлттэй. Эхний админыг `npm/server` хавтсанд үүсгэнэ. Имэйл, нууц үгээ та өөрөө оруулна:

```
npm run create-admin
```

Нууц үгээ мартвал ижил имэйлээр дахин ажиллуулж солино. Сайтаас бүртгүүлсэн хүн админ болохгүй.

Ирсэн захиалга **Захиалгууд** хуудсанд 15 секунд тутам шинэчлэгдэнэ. Түр дууссан хоолыг устгахгүйгээр **Хоол** хуудсанд унтрааж болно. Захиалгад зочны нэр, утас хадгалагддаг тул `data` хавтсыг бусдад бүү өгөөрэй. Картын хуудас туршилтынх. QPay холбоогүй бол төлбөр орсныг сайт шалгадаггүй тул ажилтан банкнаасаа хараад захиалга дээр тэмдэглэнэ. Зочдын санал **Санал** хуудсанд хадгалагдана.

Тест: хавтас бүрд `npm test`. Pull request бүр дээр GitHub Actions мөн ажиллуулна. Серверийн тохиргоог `DB_FILE`, `PORT`, `HOST`, `CORS_ORIGIN` (сайтын хаяг), `COOKIE_SECURE`, `TRUST_PROXY` хувьсагчаар солино. Сайт HTTPS дээр гарвал `COOKIE_SECURE=true`, прокси ард ажиллавал `TRUST_PROXY=1` (проксины тоо) болгоно.

---

# Getting Started with Create React App

This project was bootstrapped with [Create React App](https://github.com/facebook/create-react-app).

## Available Scripts

In the project directory, you can run:

### `npm start`

Runs the app in the development mode.\
Open [http://localhost:3000](http://localhost:3000) to view it in your browser.

The page will reload when you make changes.\
You may also see any lint errors in the console.

### `npm test`

Launches the test runner in the interactive watch mode.\
See the section about [running tests](https://facebook.github.io/create-react-app/docs/running-tests) for more information.

### `npm run build`

Builds the app for production to the `build` folder.\
It correctly bundles React in production mode and optimizes the build for the best performance.

The build is minified and the filenames include the hashes.\
Your app is ready to be deployed!

See the section about [deployment](https://facebook.github.io/create-react-app/docs/deployment) for more information.

### `npm run eject`

**Note: this is a one-way operation. Once you `eject`, you can't go back!**

If you aren't satisfied with the build tool and configuration choices, you can `eject` at any time. This command will remove the single build dependency from your project.

Instead, it will copy all the configuration files and the transitive dependencies (webpack, Babel, ESLint, etc) right into your project so you have full control over them. All of the commands except `eject` will still work, but they will point to the copied scripts so you can tweak them. At this point you're on your own.

You don't have to ever use `eject`. The curated feature set is suitable for small and middle deployments, and you shouldn't feel obligated to use this feature. However we understand that this tool wouldn't be useful if you couldn't customize it when you are ready for it.

## Learn More

You can learn more in the [Create React App documentation](https://facebook.github.io/create-react-app/docs/getting-started).

To learn React, check out the [React documentation](https://reactjs.org/).

### Code Splitting

This section has moved here: [https://facebook.github.io/create-react-app/docs/code-splitting](https://facebook.github.io/create-react-app/docs/code-splitting)

### Analyzing the Bundle Size

This section has moved here: [https://facebook.github.io/create-react-app/docs/analyzing-the-bundle-size](https://facebook.github.io/create-react-app/docs/analyzing-the-bundle-size)

### Making a Progressive Web App

This section has moved here: [https://facebook.github.io/create-react-app/docs/making-a-progressive-web-app](https://facebook.github.io/create-react-app/docs/making-a-progressive-web-app)

### Advanced Configuration

This section has moved here: [https://facebook.github.io/create-react-app/docs/advanced-configuration](https://facebook.github.io/create-react-app/docs/advanced-configuration)

### Deployment

This section has moved here: [https://facebook.github.io/create-react-app/docs/deployment](https://facebook.github.io/create-react-app/docs/deployment)

### `npm run build` fails to minify

This section has moved here: [https://facebook.github.io/create-react-app/docs/troubleshooting#npm-run-build-fails-to-minify](https://facebook.github.io/create-react-app/docs/troubleshooting#npm-run-build-fails-to-minify)
