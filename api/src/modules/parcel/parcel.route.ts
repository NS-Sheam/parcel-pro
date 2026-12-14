import { Router } from 'express';
import { USER_ROLES } from '../../constants/roles';
import { authenticate } from '../../middlewares/authenticate';
import { authorizeRoles } from '../../middlewares/authorizeRoles';
import { validateRequest } from '../../middlewares/validateRequest';
import { zodValidator } from '../../middlewares/validateZod';
import { ParcelController } from './parcel.controller';
import {
  createParcelSchema,
  listParcelsQuerySchema,
  updateParcelStatusSchema,
  updateParcelPaymentStatusSchema,
  parcelIdParamSchema,
  trackingIdParamSchema,
} from './parcel.validation';

const router = Router();

// Operators work through /operator/parcels, which limits them to their own branch.

// Public parcel tracking
router.get(
  '/tracking/:trackingId',
  validateRequest({
    params: zodValidator(trackingIdParamSchema),
  }),
  ParcelController.getParcelByTrackingId
);

// Customer's parcels
router.get(
  '/my-parcels',
  authenticate,
  authorizeRoles(USER_ROLES.CUSTOMER),
  validateRequest({
    query: zodValidator(listParcelsQuerySchema),
  }),
  ParcelController.getMyParcels
);

// Customer's private tracking view of one of their own parcels
router.get(
  '/my-parcels/tracking/:trackingId',
  authenticate,
  authorizeRoles(USER_ROLES.CUSTOMER),
  validateRequest({
    params: zodValidator(trackingIdParamSchema),
  }),
  ParcelController.getMyParcelTracking
);

// Branch-specific parcels
router.get(
  '/branch/:branchId',
  authenticate,
  authorizeRoles(USER_ROLES.ADMIN),
  validateRequest({
    query: zodValidator(listParcelsQuerySchema),
  }),
  ParcelController.getParcelsByBranch
);

// List all parcels
router.get(
  '/',
  authenticate,
  authorizeRoles(USER_ROLES.ADMIN),
  validateRequest({
    query: zodValidator(listParcelsQuerySchema),
  }),
  ParcelController.listParcels
);

// Create parcel
router.post(
  '/',
  authenticate,
  authorizeRoles(USER_ROLES.ADMIN, USER_ROLES.OPERATOR, USER_ROLES.CUSTOMER),
  validateRequest({
    body: zodValidator(createParcelSchema),
  }),
  ParcelController.createParcel
);

// Update parcel status
router.patch(
  '/:id/status',
  authenticate,
  authorizeRoles(USER_ROLES.ADMIN),
  validateRequest({
    params: zodValidator(parcelIdParamSchema),
    body: zodValidator(updateParcelStatusSchema),
  }),
  ParcelController.updateParcelStatus
);

// Update payment status
router.patch(
  '/:id/payment-status',
  authenticate,
  authorizeRoles(USER_ROLES.ADMIN),
  validateRequest({
    params: zodValidator(parcelIdParamSchema),
    body: zodValidator(updateParcelPaymentStatusSchema),
  }),
  ParcelController.updatePaymentStatus
);

// Get parcel by ID
router.get(
  '/:id',
  authenticate,
  authorizeRoles(USER_ROLES.ADMIN, USER_ROLES.CUSTOMER),
  validateRequest({
    params: zodValidator(parcelIdParamSchema),
  }),
  ParcelController.getParcelById
);

export const ParcelRoutes = router;
