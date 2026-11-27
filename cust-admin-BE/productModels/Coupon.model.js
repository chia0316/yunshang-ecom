const { Model, DataTypes } = require('sequelize');
const db = require('../database/connection');

class Coupon extends Model {}
Coupon.init(
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
      allowNull: false
    },
    code: {
      type: DataTypes.STRING(50),
      allowNull: false,
      unique: true
    },
    discount_type: {
      type: DataTypes.ENUM('percent', 'fixed'),
      allowNull: false
    },
    discount_value: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false
    },
    min_order_amount: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: true
    },
    max_uses: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    used_count: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0
    },
    expires_at: {
      type: DataTypes.DATE,
      allowNull: true
    },
    is_active: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true
    },
    // 'public' codes are listed on /api/coupons/available for anyone to
    // browse; 'exclusive' codes are omitted from that list — still valid if
    // applied directly (e.g. shared privately by email) but not discoverable.
    visibility: {
      type: DataTypes.ENUM('public', 'exclusive'),
      allowNull: false,
      defaultValue: 'public'
    },
    // Empty on both (the default, and every pre-existing coupon's implicit
    // state) means storewide — exactly today's behavior. Non-empty means
    // the discount only ever computes against cart/order lines matching
    // one of these categories OR one of these specific products (OR, not
    // AND — see utils/coupons.js resolveCoupon for why).
    applicable_category_ids: {
      type: DataTypes.ARRAY(DataTypes.INTEGER),
      allowNull: false,
      defaultValue: []
    },
    applicable_product_ids: {
      type: DataTypes.ARRAY(DataTypes.INTEGER),
      allowNull: false,
      defaultValue: []
    }
  },
  {
    sequelize: db,
    modelName: 'coupon',
    tableName: 'coupons',
    underscored: true,
    timestamps: true
  }
);

module.exports = Coupon;
