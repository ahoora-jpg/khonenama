import Link from "next/link";
export const metadata={title:"وضعیت پرداخت سایت اشتراکی",robots:{index:false,follow:false}};
export default async function WebsiteBillingResult({searchParams}:{searchParams:Promise<{status?:string}>}){
 const {status}=await searchParams;
 return <main className="container" dir="rtl"><h1>وضعیت پرداخت سایت</h1><p>{status==="paid"?"از درگاه پرداخت بازگشتید. نتیجه قطعی و اعتبار سایت را در پنل کسب‌وکار بررسی کنید.":status==="invalid"?"مشخصات بازگشت از پرداخت معتبر نیست.":"نتیجه پرداخت هنوز قطعی نیست. قبل از پرداخت دوباره وضعیت را در پنل بررسی کنید."}</p><Link href="/dashboard">بازگشت به پنل</Link></main>;
}
