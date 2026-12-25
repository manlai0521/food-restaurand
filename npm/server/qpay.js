// QPay Merchant V2: https://developer.qpay.mn/mn/docs/merchant
const SANDBOX = 'https://merchant-sandbox.qpay.mn';
const LIVE = 'https://merchant.qpay.mn';
const TIMEOUT_MS = 8000;
export const MIN_AMOUNT = 10; // QPay үүнээс бага дүнгээр нэхэмжлэх үүсгэхгүй

// Банкны аппын холбоосыг QPay-ээс ирснээр нь, өөрчлөхгүй ашиглана. Скрипт ажиллуулах холбоосыг л хасна.
const isAppLink = (link) => typeof link === 'string' && /^[a-z][a-z0-9+.-]*:/i.test(link) && !/^(javascript|data|vbscript|blob|file):/i.test(link);
const text = (value) => (typeof value === 'string' ? value : '');

export function createQpay({ clientId, clientSecret, invoiceCode, url = SANDBOX, callbackBase = '', request = fetch }) {
    // Нууц үг, төлбөр өөр хаяг руу явахаас сэргийлнэ
    if (![SANDBOX, LIVE].includes(url)) throw new Error(`QPAY_URL нь ${SANDBOX} эсвэл ${LIVE} байна`);

    async function send(method, path, authorization, body) {
        const res = await request(url + path, {
            method,
            headers: { Authorization: authorization, ...(body && { 'Content-Type': 'application/json' }) },
            body: body && JSON.stringify(body),
            signal: AbortSignal.timeout(TIMEOUT_MS),
        });
        const data = await res.json().catch(() => undefined);
        if (res.ok) return data;
        // Нэвтрэх мэдээлэл, хүсэлтийн биеийг алдаанд бичихгүй
        throw Object.assign(new Error(`QPay ${method} ${path.split('/').slice(0, 4).join('/')}: ${res.status} ${text(data?.message) || text(data?.error)}`), { qpayStatus: res.status });
    }

    // Token-ийг хугацаа дуустал дахин ашиглана: QPay олон дахин авахыг хориглодог
    let token;
    const accessToken = () => {
        if (token && (token.until === undefined || token.until > Date.now())) return token.value;
        const next = { until: undefined };
        next.value = send('POST', '/v2/auth/token', `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString('base64')}`).then((data) => {
            if (!text(data?.access_token)) throw new Error('QPay token ирсэнгүй');
            // expires_in нь үлдсэн секунд биш, дуусах цаг (Unix, секунд)
            next.until = Number(data.expires_in) * 1000 - 60000 || Date.now();
            return data.access_token;
        });
        next.value.catch(() => { if (token === next) token = undefined; });
        token = next;
        return next.value;
    };

    async function call(method, path, body) {
        const used = await accessToken();
        try {
            return await send(method, path, `Bearer ${used}`, body);
        } catch (err) {
            if (![401, 403].includes(err.qpayStatus)) throw err;
            // Token хугацаанаасаа өмнө хүчингүй болж болно: шинийг авч ганц удаа давтана
            if (token && await token.value.catch(() => undefined) === used) token = undefined;
            return send(method, path, `Bearer ${await accessToken()}`, body);
        }
    }

    return {
        test: url === SANDBOX,
        // number: давтагдахгүй дугаар. secret: callback-ийг QPay-ээс өөр хүн дуудахгүй байх хаяг
        async createInvoice({ number, orderId, amount, secret }) {
            const data = await call('POST', '/v2/invoice', {
                invoice_code: invoiceCode,
                sender_invoice_no: number,
                invoice_receiver_code: `order${orderId}`,
                invoice_description: `Order ${orderId}`,
                amount,
                ...(callbackBase && { callback_url: `${callbackBase}/qpay/callback/${secret}` }),
            });
            if (!text(data?.invoice_id) || !/^[A-Za-z0-9+/=\s]+$/.test(text(data.qr_image))) throw new Error('QPay нэхэмжлэх дутуу ирлээ');
            const urls = Array.isArray(data.urls) ? data.urls : [];
            return {
                invoiceId: data.invoice_id,
                qrImage: data.qr_image,
                banks: urls.filter((bank) => isAppLink(bank?.link)).map(({ name, description, logo, link }) => ({
                    name: text(description) || text(name), logo: /^https:\/\//.test(text(logo)) ? logo : '', link,
                })),
            };
        },
        async paidAmount(invoiceId) {
            let data;
            try {
                data = await call('POST', '/v2/payment/check', { object_type: 'INVOICE', object_id: invoiceId, offset: { page_number: 1, page_limit: 100 } });
            } catch (err) {
                if (err.qpayStatus === 422) return 0; // PAYMENT_NOTFOUND: хараахан төлөөгүй
                throw err;
            }
            const rows = Array.isArray(data?.rows) ? data.rows : [];
            return rows.filter((row) => row?.payment_status === 'PAID' && (row.payment_currency ?? 'MNT') === 'MNT')
                .reduce((sum, row) => sum + (Number(row.payment_amount) || 0), 0);
        },
        cancelInvoice: (invoiceId) => call('DELETE', `/v2/invoice/${encodeURIComponent(invoiceId)}`),
    };
}

// Гурван утга гурвуулаа байвал л асна. Өгөөгүй бол undefined: төлбөрийг ажилтан гараар шалгана.
export function qpayFromEnv(env, options) {
    const [clientId, clientSecret, invoiceCode, url] = ['QPAY_CLIENT_ID', 'QPAY_CLIENT_SECRET', 'QPAY_INVOICE_CODE', 'QPAY_URL'].map((name) => (env[name] || '').trim());
    if (!clientId || !clientSecret || !invoiceCode) return undefined;
    try {
        return createQpay({ clientId, clientSecret, invoiceCode, ...(url && { url: url.replace(/\/+$/, '') }), callbackBase: (env.QPAY_CALLBACK_BASE || '').trim().replace(/\/+$/, ''), ...options });
    } catch (err) {
        console.error(err); // буруу тохиргоо бусад хэсгийг унагахгүй
        return undefined;
    }
}
