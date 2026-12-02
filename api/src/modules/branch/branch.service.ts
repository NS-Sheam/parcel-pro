import { IBranch } from './branch.interface';
import { Branch } from './branch.model';

const getAllBranches = async () => {
  const branches = await Branch.find();
  return branches;
};

const createBranch = async (payload: IBranch) => {
  const existingBranch = await Branch.findOne({ branchCode: payload.branchCode });
  if (existingBranch) {
    throw new Error(`Branch with code ${payload.branchCode} already exists.`);
  }

  const branch = await Branch.create(payload);

  return branch;
};

const getBranchById = async (id: string) => {
  const branch = await Branch.findById(id);

  if (!branch) {
    throw new Error(`Branch with id ${id} not found.`);
  }
  return branch;
};

export const BranchService = {
  getAllBranches,
  createBranch,
  getBranchById,
};
