import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = { title: "21:30 仰卧起坐打卡站", description: "每天完成 30 个仰卧起坐，和大家一起坚持。" };
export default function RootLayout({children}:{children:React.ReactNode}) {
 return <html lang="zh-CN"><body>{children}</body></html>;
}