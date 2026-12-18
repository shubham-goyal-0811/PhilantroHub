export type Role = "User" | "NGO" | "Admin" | "";

export type VerificationStatus = "pending" | "verified" | "rejected";

export interface UserRef {
    _id?: string;
    fullName?: string;
    username?: string;
    darpanId?: string;
    verification?: { status?: VerificationStatus };
}

export interface Ngo {
    _id: string;
    name: string;
    description?: string;
    address?: string;
    category?: string;
    logo?: string;
    createdBy?: UserRef | string;
}

export interface Ticket {
    _id: string;
    ngo?: Ngo | string;
    amount: string;
    cause: string;
    donor?: string[];
    createdAt?: string;
}

/** An NGO as its owner sees it: includes contact details and its tickets. */
export interface OwnNgo extends Ngo {
    email: string;
    contactNo: string;
    raise: Ticket[];
}

export interface Profile {
    _id: string;
    username: string;
    email: string;
    fullName: string;
    avatar?: string;
    role: Role;
    mobileNo?: string;
    donation?: string[];
    createdAt?: string;
    darpanId?: string;
    ngoDocument?: string;
    verification?: { status?: VerificationStatus; note?: string; reviewedAt?: string };
}

export const founderOf = (ngo: Ngo) =>
    typeof ngo.createdBy === "object" ? ngo.createdBy?.fullName || ngo.createdBy?.username : undefined;

export const ngoIdOf = (t: Ticket) => (typeof t.ngo === "object" ? t.ngo?._id : t.ngo);

export const ownerOf = (ngo: Ngo): UserRef | undefined =>
    typeof ngo.createdBy === "object" ? ngo.createdBy : undefined;

/** NGO Darpan unique ID: state code / year / serial, e.g. DL/2017/0123456. */
export const DARPAN_ID = /^[A-Z]{2}\/\d{4}\/\d{6,8}$/;
export const normaliseDarpan = (v: string) => v.toUpperCase().replace(/\s+/g, "");
export const DARPAN_SEARCH_URL = "https://ngodarpan.gov.in/";
