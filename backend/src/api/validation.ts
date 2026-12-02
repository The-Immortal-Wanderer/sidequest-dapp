import { isAddress } from "ethers";
import { z } from "zod";

export const address = z.string().refine((a) => isAddress(a), "invalid address").transform((a) => a.toLowerCase());
