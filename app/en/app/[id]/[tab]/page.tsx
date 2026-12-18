import { AppFiche, appMetadata, appTabStaticParams, type AppTab } from "@/lib/appByPackage";

type Props = { params: Promise<{ id: string; tab: AppTab }> };

export const dynamicParams = false;
export const generateStaticParams = appTabStaticParams;
export async function generateMetadata({ params }: Props) {
    const { id, tab } = await params;
    return appMetadata("en", id, tab);
}

export default async function AppByPackageTabPage({ params }: Props) {
    const { id, tab } = await params;
    return <AppFiche lang="en" id={id} tab={tab} />;
}
