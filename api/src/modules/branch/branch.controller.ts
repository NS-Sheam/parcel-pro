import { NextFunction, Request, Response } from 'express';
import { BranchService } from './branch.service';

const getAllBranches = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await BranchService.getAllBranches();
    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

const createBranch = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await BranchService.createBranch(req.body);

    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
};
const getBranchById = async (req: Request, res: Response, next: NextFunction) => {
  // api/asdlfdfk
  // /branch/:id
  try {
    const { id } = req.params as { id: string };
    const result = await BranchService.getBranchById(id);
    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

export const BranchController = {
  getAllBranches,
  createBranch,
  getBranchById,
};
