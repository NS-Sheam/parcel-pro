import { redirect } from "next/navigation";

export default function CustomerBookingsRedirectPage() {
  redirect("/dashboard/customer/parcels");
}
