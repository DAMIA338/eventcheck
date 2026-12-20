"""add ticket categories

Revision ID: a1c9293ab4b5
Revises: 0001_initial_schema
Create Date: 2026-12-18 18:29:21.086734

"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "a1c9293ab4b5"
down_revision: str | Sequence[str] | None = "0001_initial_schema"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "ticket_categories",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("event_id", sa.Integer(), nullable=False),
        sa.Column(
            "name",
            sa.Enum("STANDARD", "STUDENT", "STAFF", name="ticket_category_name", native_enum=False),
            nullable=False,
        ),
        sa.Column("price", sa.Float(), nullable=False),
        sa.Column("quota", sa.Integer(), nullable=False),
        sa.Column("available_seats", sa.Integer(), nullable=False),
        sa.CheckConstraint("available_seats <= quota", name="ck_ticket_categories_available_lte_quota"),
        sa.CheckConstraint("available_seats >= 0", name="ck_ticket_categories_available_non_negative"),
        sa.CheckConstraint("price >= 0", name="ck_ticket_categories_price_non_negative"),
        sa.CheckConstraint("quota > 0", name="ck_ticket_categories_quota_positive"),
        sa.ForeignKeyConstraint(["event_id"], ["events.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("event_id", "name", name="uq_event_category_name"),
    )
    op.create_index(op.f("ix_ticket_categories_event_id"), "ticket_categories", ["event_id"], unique=False)
    op.create_index(op.f("ix_ticket_categories_id"), "ticket_categories", ["id"], unique=False)

    with op.batch_alter_table("tickets") as batch_op:
        batch_op.add_column(sa.Column("category_id", sa.Integer(), nullable=True))
        batch_op.create_index(op.f("ix_tickets_category_id"), ["category_id"], unique=False)
        batch_op.create_foreign_key(
            "fk_tickets_category_id",
            "ticket_categories",
            ["category_id"],
            ["id"],
            ondelete="SET NULL",
        )


def downgrade() -> None:
    with op.batch_alter_table("tickets") as batch_op:
        batch_op.drop_constraint("fk_tickets_category_id", type_="foreignkey")
        batch_op.drop_index(op.f("ix_tickets_category_id"))
        batch_op.drop_column("category_id")

    op.drop_index(op.f("ix_ticket_categories_id"), table_name="ticket_categories")
    op.drop_index(op.f("ix_ticket_categories_event_id"), table_name="ticket_categories")
    op.drop_table("ticket_categories")