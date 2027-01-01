import GroupPage from "@/components/company/GroupPage";
import { groupPages } from "@/components/company/manual";
import { groupMetadata } from "@/lib/metadata";

type Props = { params: Promise<{ group: string }> };

export async function generateStaticParams() {
    return (await groupPages()).map(({ group }) => ({ group }));
}

export async function generateMetadata({ params }: Props) {
    return groupMetadata("fr", (await params).group);
}

export default async function Page({ params }: Props) {
    return <GroupPage group={(await params).group} lang="fr" />;
}
