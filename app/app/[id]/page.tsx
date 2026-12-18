import { AppFiche, appMetadata, appStaticParams } from "@/lib/appByPackage";

type Props = { params: Promise<{ id: string }> };

export const dynamicParams = false;
export const generateStaticParams = appStaticParams;
export const generateMetadata = async ({ params }: Props) => appMetadata("fr", (await params).id);

export default async function AppByPackagePage({ params }: Props) {
    return <AppFiche lang="fr" id={(await params).id} />;
}
