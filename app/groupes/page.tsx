import GroupsIndex from "@/components/company/GroupsIndex";
import { groupsIndexMetadata } from "@/lib/metadata";

export const metadata = groupsIndexMetadata("fr");

export default function Page() {
    return <GroupsIndex lang="fr" />;
}
